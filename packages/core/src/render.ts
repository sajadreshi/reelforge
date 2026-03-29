import path from "node:path";
import fs from "node:fs/promises";
import os from "node:os";
import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";
import type { RenderPlan } from "./types.js";
import { preprocessImages } from "./preprocess.js";

export async function renderReel(
  inputDir: string,
  renderPlan: RenderPlan,
): Promise<string> {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "reelforge-"));

  try {
    const processedPlan = await preprocessImages(inputDir, renderPlan, tmpDir);

    const entryPoint = path.resolve(
      import.meta.dirname,
      "compositions",
      "Reel.js",
    );

    const bundleLocation = await bundle({
      entryPoint,
      webpackOverride: (config) => config,
    });

    const inputProps = {
      clips: processedPlan.clips,
      transitionDurationInFrames: processedPlan.transitionDurationInFrames,
    };

    const totalFrames = processedPlan.clips.reduce(
      (sum, clip) => sum + clip.durationInFrames,
      0,
    ) - (processedPlan.clips.length - 1) * processedPlan.transitionDurationInFrames;

    const composition = await selectComposition({
      serveUrl: bundleLocation,
      id: "Reel",
      inputProps,
    });

    composition.durationInFrames = totalFrames;
    composition.fps = processedPlan.fps;
    composition.width = processedPlan.width;
    composition.height = processedPlan.height;

    const outputPath = path.resolve(processedPlan.outputFilename);

    await renderMedia({
      composition,
      serveUrl: bundleLocation,
      codec: "h264",
      outputLocation: outputPath,
      inputProps,
    });

    return outputPath;
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
}
