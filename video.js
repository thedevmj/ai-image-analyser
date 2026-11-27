(function () {
    'use strict';

    const fpsToInterval = AIUtils.fpsToInterval;
    const clamp = AIUtils.clamp;
    const formatLabel = AIUtils.formatLabel;
    const fitCanvasSize = AIUtils.fitCanvasSize;
    const isDetectionVisible = AIUtils.isDetectionVisible;

    const MAX_CANVAS_WIDTH = 1280;
    const CANVAS_FONT = '600 13px ui-monospace, SFMono-Regular, Menlo, monospace';
    const BOX_COLOR = '#facc15';
    const LABEL_BACKGROUND = 'rgba(8, 11, 16, 0.88)';

    const video = document.getElementById('video');
    const canvas = document.getElementById('c1');
    const ctx = canvas.getContext('2d');
    const detectionCanvas = document.createElement('canvas');
    const detectionCtx = detectionCanvas.getContext('2d');
    const aiToggle = document.getElementById('ai');
    const fpsSlider = document.getElementById('fps');
    const fpsValue = document.getElementById('fpsValue');
    const confidenceSlider = document.getElementById('minConfidence');
    const confidenceValue = document.getElementById('confidenceValue');
    const status = document.getElementById('status');
    const retryButton = document.getElementById('retry');
    const snapshotButton = document.getElementById('snapshot');
    const resolution = document.getElementById('resolution');
    const objectCount = document.getElementById('objectCount');
    const detectionCount = document.getElementById('detectionCount');
    const detectionList = document.getElementById('detectionList');

    const constraints = {
        audio: false,
        video: { facingMode: { ideal: 'environment' } }
    };

    let detector = null;
    let modelMessage = 'Loading the detection model…';
    let cameraMessage = 'Waiting for camera permission…';
    let modelReady = false;
    let modelError = false;
    let cameraReady = false;
    let cameraError = false;
    let ready = false;
    let aiEnabled = false;
    let detectionInFlight = false;
    let lastResults = [];
    let detectionTimeout = 0;
    let stream = null;
    let frameInterval = fpsToInterval(fpsSlider.value);
    let minConfidence = Number(confidenceSlider.value) / 100;

    function setStatus(message, state) {
        if (status.textContent !== message) {
            status.textContent = message;
        }
        status.dataset.state = state;
    }

    function refreshStatus() {
        if (!modelReady) {
            setStatus(modelMessage, modelError ? 'error' : 'loading');
        } else if (!cameraReady) {
            setStatus(cameraMessage, cameraError ? 'error' : 'loading');
        } else if (video.readyState < 2 || !video.videoWidth) {
            setStatus('Starting the camera feed…', 'loading');
        } else {
            setStatus(aiEnabled ? 'Detection active.' : 'Ready. Enable AI to detect objects.', 'ready');
        }
    }

    function updateReadiness() {
        const next = modelReady && cameraReady && video.readyState >= 2 && video.videoWidth > 0;
        if (next !== ready) {
            ready = next;
            aiToggle.disabled = !ready;
            snapshotButton.disabled = !ready;
            refreshStatus();
        }
        return ready;
    }

    function setCameraMessage(message, error) {
        cameraMessage = message;
        cameraError = Boolean(error);
        refreshStatus();
    }

    function updateFps() {
        frameInterval = fpsToInterval(fpsSlider.value);
        fpsValue.textContent = fpsSlider.value;
    }

    function updateConfidence() {
        minConfidence = Number(confidenceSlider.value) / 100;
        confidenceValue.textContent = confidenceSlider.value + '%';
        renderDetections(lastResults);
    }

    function renderDetections(results) {
        const visible = results
            .filter(function (item) {
                return isDetectionVisible(item, minConfidence);
            })
            .sort(function (a, b) {
                return b.confidence - a.confidence;
            });

        detectionCount.textContent = String(visible.length);
        objectCount.textContent = visible.length + (visible.length === 1 ? ' object' : ' objects');
        detectionList.replaceChildren();

        if (!visible.length) {
            const empty = document.createElement('li');
            empty.className = 'empty';
            empty.textContent = aiEnabled ? 'No objects detected yet.' : 'Waiting for detection…';
            detectionList.appendChild(empty);
            return;
        }

        visible.slice(0, 6).forEach(function (item) {
            const percent = Math.round(item.confidence * 100);
            const row = document.createElement('li');
            row.className = 'detection-item';

            const label = document.createElement('span');
            label.className = 'detection-label';
            label.textContent = item.label;

            const score = document.createElement('span');
            score.className = 'detection-score';
            score.textContent = percent + '%';

            const meter = document.createElement('span');
            meter.className = 'meter';
            const fill = document.createElement('span');
            fill.style.width = percent + '%';
            meter.appendChild(fill);

            row.append(label, score, meter);
            detectionList.appendChild(row);
        });
    }

    function stopStream(mediaStream) {
        mediaStream.getTracks().forEach(function (track) {
            track.stop();
        });
    }

    function startCamera() {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            setCameraMessage('Camera access requires a modern browser on localhost or HTTPS.', true);
            retryButton.hidden = false;
            return;
        }

        setCameraMessage('Waiting for camera permission…', false);
        retryButton.hidden = true;

        navigator.mediaDevices.getUserMedia(constraints).then(function (mediaStream) {
            if (stream) {
                stopStream(stream);
            }
            stream = mediaStream;
            video.srcObject = mediaStream;
            cameraReady = true;
            cameraError = false;
            retryButton.hidden = true;
            updateReadiness();
        }).catch(function (error) {
            cameraReady = false;
            cameraError = true;
            ready = false;
            aiToggle.disabled = true;
            snapshotButton.disabled = true;
            const messages = {
                NotAllowedError: 'Camera permission was denied. Allow camera access in your browser, then retry.',
                NotFoundError: 'No camera was found. Connect a camera, then retry.',
                NotReadableError: 'The camera is in use by another app. Close it, then retry.',
                OverconstrainedError: 'The requested camera is unavailable. Try again.'
            };
            setCameraMessage(messages[error.name] || 'Could not start the camera.', true);
            retryButton.hidden = false;
        });
    }

    function onModelLoaded() {
        modelReady = true;
        modelError = false;
        updateReadiness();
    }

    function loadModel() {
        if (typeof ml5 === 'undefined' || typeof ml5.objectDetector !== 'function') {
            modelMessage = 'Could not load ml5.js. Check your connection and reload.';
            modelError = true;
            refreshStatus();
            return;
        }
        try {
            detector = ml5.objectDetector('cocossd', {}, onModelLoaded);
        } catch (error) {
            modelMessage = 'Could not start the detection model.';
            modelError = true;
            refreshStatus();
        }
    }

    function drawFrame() {
        const size = fitCanvasSize(video.videoWidth, video.videoHeight, MAX_CANVAS_WIDTH);
        if (canvas.width !== size.width || canvas.height !== size.height) {
            canvas.width = size.width;
            canvas.height = size.height;
            resolution.textContent = size.width + ' × ' + size.height;
        }
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    }

    function drawDetections(results) {
        ctx.font = CANVAS_FONT;
        ctx.lineWidth = 2;
        ctx.strokeStyle = BOX_COLOR;

        results.forEach(function (item) {
            if (!isDetectionVisible(item, minConfidence)) {
                return;
            }
            const x = clamp(item.x, 0, Math.max(0, canvas.width - 1));
            const y = clamp(item.y, 0, Math.max(0, canvas.height - 1));
            const width = clamp(item.width, 0, canvas.width - x);
            const height = clamp(item.height, 0, canvas.height - y);
            const label = formatLabel(item.label, item.confidence);
            const textWidth = ctx.measureText(label).width;
            const textX = clamp(x, 0, Math.max(0, canvas.width - textWidth - 8));
            const textY = y > 18 ? y - 4 : y + 16;

            ctx.fillStyle = LABEL_BACKGROUND;
            ctx.fillRect(textX, textY - 15, textWidth + 10, 19);
            ctx.fillStyle = BOX_COLOR;
            ctx.fillText(label, textX + 5, textY);
            ctx.strokeRect(x, y, width, height);
        });
    }

    function tick() {
        window.setTimeout(tick, frameInterval);

        if (document.hidden || !updateReadiness()) {
            return;
        }

        drawFrame();
        if (aiEnabled && lastResults.length) {
            drawDetections(lastResults);
        }

        if (aiEnabled && !detectionInFlight && detector) {
            detectionCanvas.width = canvas.width;
            detectionCanvas.height = canvas.height;
            detectionCtx.drawImage(video, 0, 0, detectionCanvas.width, detectionCanvas.height);
            detectionInFlight = true;
            detectionTimeout = window.setTimeout(function () {
                detectionInFlight = false;
            }, 4000);
            detector.detect(detectionCanvas, function (error, results) {
                window.clearTimeout(detectionTimeout);
                detectionInFlight = false;
                if (error) {
                    setStatus('Detection failed. Try lowering the frame rate.', 'error');
                    return;
                }
                lastResults = results || [];
                renderDetections(lastResults);
            });
        }
    }

    function saveSnapshot() {
        if (!canvas.width || !canvas.height) {
            return;
        }
        const link = document.createElement('a');
        link.href = canvas.toDataURL('image/png');
        link.download = 'ai-image-analyser-' + Date.now() + '.png';
        link.click();
    }

    aiToggle.addEventListener('change', function () {
        aiEnabled = aiToggle.checked;
        if (!aiEnabled) {
            lastResults = [];
            renderDetections([]);
        }
        refreshStatus();
    });
    fpsSlider.addEventListener('input', updateFps);
    confidenceSlider.addEventListener('input', updateConfidence);
    retryButton.addEventListener('click', startCamera);
    snapshotButton.addEventListener('click', saveSnapshot);
    window.addEventListener('pagehide', function () {
        if (stream) {
            stopStream(stream);
        }
    });

    updateFps();
    updateConfidence();
    renderDetections([]);
    refreshStatus();
    loadModel();
    startCamera();
    tick();
})();
