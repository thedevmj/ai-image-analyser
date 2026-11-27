(function () {
    'use strict';

    const fpsToInterval = AIUtils.fpsToInterval;
    const clamp = AIUtils.clamp;
    const formatLabel = AIUtils.formatLabel;
    const fitCanvasSize = AIUtils.fitCanvasSize;
    const isDetectionVisible = AIUtils.isDetectionVisible;

    const MAX_CANVAS_WIDTH = 1280;
    const CANVAS_FONT = '15px Arial';
    const BOX_COLOR = '#ff3b30';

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

    const constraints = {
        audio: false,
        video: { facingMode: { ideal: 'environment' } }
    };

    let detector = null;
    let modelMessage = 'Loading the detection model…';
    let cameraMessage = 'Waiting for camera permission…';
    let modelReady = false;
    let cameraReady = false;
    let ready = false;
    let aiEnabled = false;
    let detectionInFlight = false;
    let lastResults = [];
    let detectionTimeout = 0;
    let stream = null;
    let frameInterval = fpsToInterval(fpsSlider.value);
    let minConfidence = Number(confidenceSlider.value) / 100;

    function refreshStatus() {
        let message;
        if (!modelReady) {
            message = modelMessage;
        } else if (!cameraReady) {
            message = cameraMessage;
        } else if (video.readyState < 2 || !video.videoWidth) {
            message = 'Starting the camera feed…';
        } else {
            message = 'Ready. Enable AI to detect objects.';
        }
        if (status.textContent !== message) {
            status.textContent = message;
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

    function setCameraMessage(message) {
        cameraMessage = message;
        refreshStatus();
    }

    function updateFps() {
        frameInterval = fpsToInterval(fpsSlider.value);
        fpsValue.textContent = fpsSlider.value;
    }

    function updateConfidence() {
        minConfidence = Number(confidenceSlider.value) / 100;
        confidenceValue.textContent = confidenceSlider.value + '%';
    }

    function stopStream(mediaStream) {
        mediaStream.getTracks().forEach(function (track) {
            track.stop();
        });
    }

    function startCamera() {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            setCameraMessage('Camera access requires a modern browser on localhost or HTTPS.');
            retryButton.hidden = false;
            return;
        }

        setCameraMessage('Waiting for camera permission…');
        retryButton.hidden = true;

        navigator.mediaDevices.getUserMedia(constraints).then(function (mediaStream) {
            if (stream) {
                stopStream(stream);
            }
            stream = mediaStream;
            video.srcObject = mediaStream;
            cameraReady = true;
            retryButton.hidden = true;
            updateReadiness();
        }).catch(function (error) {
            cameraReady = false;
            ready = false;
            aiToggle.disabled = true;
            snapshotButton.disabled = true;
            const messages = {
                NotAllowedError: 'Camera permission was denied. Allow camera access in your browser, then retry.',
                NotFoundError: 'No camera was found. Connect a camera, then retry.',
                NotReadableError: 'The camera is in use by another app. Close it, then retry.',
                OverconstrainedError: 'The requested camera is unavailable. Try again.'
            };
            setCameraMessage(messages[error.name] || 'Could not start the camera.');
            retryButton.hidden = false;
        });
    }

    function onModelLoaded() {
        modelReady = true;
        updateReadiness();
    }

    function loadModel() {
        if (typeof ml5 === 'undefined' || typeof ml5.objectDetector !== 'function') {
            modelMessage = 'Could not load ml5.js. Check your connection and reload.';
            refreshStatus();
            return;
        }
        try {
            detector = ml5.objectDetector('cocossd', {}, onModelLoaded);
        } catch (error) {
            modelMessage = 'Could not start the detection model.';
            refreshStatus();
        }
    }

    function drawFrame() {
        const size = fitCanvasSize(video.videoWidth, video.videoHeight, MAX_CANVAS_WIDTH);
        if (canvas.width !== size.width) {
            canvas.width = size.width;
        }
        if (canvas.height !== size.height) {
            canvas.height = size.height;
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

            ctx.fillStyle = BOX_COLOR;
            ctx.fillRect(textX, textY - 14, textWidth + 8, 18);
            ctx.fillStyle = '#fff';
            ctx.fillText(label, textX + 4, textY);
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
                    status.textContent = 'Detection failed. Try lowering the frame rate.';
                    return;
                }
                lastResults = results || [];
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
        }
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
    refreshStatus();
    loadModel();
    startCamera();
    tick();
})();
