# ReelForge

Video generation platform that takes images + a JSON render plan and produces MP4 reels using [Remotion](https://www.remotion.dev/).

## Setup

```bash
npm install
npm run build
```

## Usage

### CLI

```bash
npx reelforge render --plan plan.json --assets ./photos --output output.mp4
```

### Render Plan Format

Create a JSON file describing your video:

```json
{
  "fps": 30,
  "width": 1080,
  "height": 1920,
  "slides": [
    {
      "image": "photo1.jpg",
      "duration": 3,
      "text": "Welcome",
      "effect": "zoom_in"
    },
    {
      "image": "photo2.jpg",
      "duration": 2.5,
      "effect": "pan_left"
    }
  ]
}
```

### Slide Options

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `image` | string | yes | Filename of the image in the assets directory |
| `duration` | number | yes | Duration in seconds |
| `text` | string | no | Text overlay shown at bottom-center |
| `effect` | string | no | `"zoom_in"`, `"zoom_out"`, `"pan_left"`, `"pan_right"`, or `"fade"` |

### Programmatic API

```ts
import { processAssets, renderVideo } from "@reelforge/core";

// 1. Pre-process images (smart crop to 9:16)
await processAssets("./raw-photos", "./processed", { aspectRatio: "9:16" });

// 2. Render the video
const plan = { fps: 30, slides: [{ image: "photo1.jpg", duration: 3 }] };
await renderVideo(plan, "./processed", "output.mp4");
```

## Packages

| Package | Description |
|---------|-------------|
| `@reelforge/core` | Render engine — Sharp preprocessing, Remotion compositions, CLI |
| `@reelforge/api` | REST API server (placeholder) |
| `@reelforge/web` | Next.js web app (placeholder) |

## Requirements

- Node.js 18+
- Chrome/Chromium (used by Remotion for rendering)
