const test = require('node:test');
const assert = require('node:assert/strict');
const {
    fpsToInterval,
    clamp,
    formatLabel,
    fitCanvasSize,
    isDetectionVisible
} = require('../utils.js');

test('fpsToInterval converts and clamps fps', () => {
    assert.equal(fpsToInterval(50), 20);
    assert.equal(fpsToInterval(1), 1000);
    assert.equal(fpsToInterval(60), 1000 / 60);
    assert.equal(fpsToInterval(0), 1000 / 50);
    assert.equal(fpsToInterval('bad'), 1000 / 50);
});

test('clamp keeps values in range', () => {
    assert.equal(clamp(5, 0, 10), 5);
    assert.equal(clamp(-1, 0, 10), 0);
    assert.equal(clamp(11, 0, 10), 10);
});

test('formatLabel shows label and percentage', () => {
    assert.equal(formatLabel('person', 0.9123), 'person - 91.23%');
});

test('fitCanvasSize caps width and preserves aspect ratio', () => {
    assert.deepEqual(fitCanvasSize(0, 0, 1280), { width: 0, height: 0 });
    assert.deepEqual(fitCanvasSize(640, 480, 1280), { width: 640, height: 480 });
    assert.deepEqual(fitCanvasSize(1920, 1080, 1280), { width: 1280, height: 720 });
});

test('isDetectionVisible filters by confidence', () => {
    assert.equal(isDetectionVisible({ confidence: 0.8 }, 0.5), true);
    assert.equal(isDetectionVisible({ confidence: 0.4 }, 0.5), false);
    assert.equal(isDetectionVisible(null, 0.5), false);
    assert.equal(isDetectionVisible({}, 0.5), false);
});
