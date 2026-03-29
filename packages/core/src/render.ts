import path from "node:path";
import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";
import type { RenderPlan } from "./types.js";

export async function renderVideo(
  plan: RenderPlan,
  assetsDir: string,
  outputPath: string,
  onProgress?: (progress: number) => void,
): Promise<string> {
  const fps = plan.fps ?? 30;
  const width = plan.width ?? 1080;
  const height = plan.height ?? 1920;
  const transitionFrames = Math.round(fps * 0.5);

  const slides = plan.slides.map((slide) => ({
    asset: slide.asset,
    type: slide.type ?? "image",
    durationInFrames: Math.round(slide.duration * fps),
    text: slide.text,
    effect: slide.effect,
    trimStart: slide.trimStart,
    trimEnd: slide.trimEnd,
    playbackRate: slide.playbackRate,
    muted: slide.muted ?? true,
  }));

  const inputProps = { slides, transitionFrames };

  const totalFrames =
    slides.reduce((sum, s) => sum + s.durationInFrames, 0) -
    (slides.length - 1) * transitionFrames;

  const entryPoint = path.resolve(
    import.meta.dirname,
    "compositions",
    "entry.js",
  );

  const bundleLocation = await bundle({
    entryPoint,
    publicDir: path.resolve(assetsDir),
    webpackOverride: (config) => config,
  });

  const composition = await selectComposition({
    serveUrl: bundleLocation,
    id: "FastCuts",
    inputProps,
  });

  composition.durationInFrames = totalFrames;
  composition.fps = fps;
  composition.width = width;
  composition.height = height;

  const resolvedOutput = path.resolve(outputPath);

  await renderMedia({
    composition,
    serveUrl: bundleLocation,
    codec: "h264",
    outputLocation: resolvedOutput,
    inputProps,
    onProgress: onProgress
      ? ({ renderedFrames }) => {
          onProgress(Math.min(renderedFrames / totalFrames, 1));
        }
      : undefined,
  });

  return resolvedOutput;
}
