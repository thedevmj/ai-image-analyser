(function (root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) {
        module.exports = api;
    } else {
        root.AIUtils = api;
    }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
    'use strict';

    function fpsToInterval(fps) {
        const value = Number(fps);
        if (!Number.isFinite(value) || value <= 0) {
            return 1000 / 50;
        }
        return 1000 / Math.min(Math.max(value, 1), 60);
    }

    function clamp(value, min, max) {
        return Math.min(Math.max(value, min), max);
    }

    function formatLabel(label, confidence) {
        return label + ' - ' + (confidence * 100).toFixed(2) + '%';
    }

    function fitCanvasSize(width, height, maxWidth) {
        if (!width || !height) {
            return { width: 0, height: 0 };
        }
        const scale = Math.min(1, maxWidth / width);
        return {
            width: Math.max(1, Math.round(width * scale)),
            height: Math.max(1, Math.round(height * scale))
        };
    }

    function isDetectionVisible(detection, minConfidence) {
        return Boolean(detection) &&
            Number.isFinite(detection.confidence) &&
            detection.confidence >= minConfidence;
    }

    return {
        fpsToInterval: fpsToInterval,
        clamp: clamp,
        formatLabel: formatLabel,
        fitCanvasSize: fitCanvasSize,
        isDetectionVisible: isDetectionVisible
    };
});
