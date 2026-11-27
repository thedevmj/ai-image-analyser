# AI Image Analyser

Real-time object detection in the browser using your device camera. A COCO-SSD model runs locally in the page and draws labelled bounding boxes with confidence scores over the live video feed.

## Features

- Live detection with labelled boxes and confidence scores
- Switch to turn the AI overlay on or off
- Slider to control the processing frame rate
- Front or rear camera support on desktop and mobile

## Getting started

This is a static site with no build step. Browsers only allow camera access on secure origins, so serve the files from `localhost` instead of opening `index.html` directly.

With Node.js:

```bash
npx serve .
```

Then open the address shown (usually `http://localhost:3000`) and allow camera access.

## Usage

1. Allow camera access when prompted.
2. Wait for the model to load and the **AI overlay** switch to become enabled.
3. Toggle detection on, tune the **frame rate** and **minimum confidence**, then read the live detections list.
4. Use **Save snapshot** to download the annotated frame. Everything runs on your device.

## Built with

- HTML, CSS and vanilla JavaScript
- [ml5.js](https://ml5js.org/) with the COCO-SSD model
