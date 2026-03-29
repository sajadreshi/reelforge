import path from "node:path";
import fs from "node:fs/promises";
import { runFfmpeg } from "./ffmpeg.js";
import type { OverlayEffect } from "./types.js";

export async function applyOverlay(
  inputPath: string,
  outputPath: string,
  overlay: OverlayEffect,
  dimensions: { width: number; height: number },
): Promise<string> {
  if (overlay === "none") {
    if (inputPath !== outputPath) {
      await fs.copyFile(inputPath, outputPath);
    }
    return outputPath;
  }

  const args = buildOverlayArgs(inputPath, outputPath, overlay, dimensions);
  await runFfmpeg(args);
  return outputPath;
}

export async function applyOverlays(
  inputPath: string,
  outputPath: string,
  overlays: OverlayEffect[],
  dimensions: { width: number; height: number },
): Promise<string> {
  const effective = overlays.filter((o) => o !== "none");
  if (effective.length === 0) {
    if (inputPath !== outputPath) {
      await fs.copyFile(inputPath, outputPath);
    }
    return outputPath;
  }

  const dir = path.dirname(outputPath);
  let currentInput = inputPath;

  for (let i = 0; i < effective.length; i++) {
    const isLast = i === effective.length - 1;
    const currentOutput = isLast
      ? outputPath
      : path.join(dir, `_overlay_temp_${i}_${path.basename(outputPath)}`);

    await applyOverlay(currentInput, currentOutput, effective[i], dimensions);

    if (i > 0 && currentInput !== inputPath) {
      await fs.unlink(currentInput).catch(() => {});
    }

    currentInput = currentOutput;
  }

  return outputPath;
}

export async function applyOverlayVideo(
  inputPath: string,
  outputPath: string,
  overlay: OverlayEffect,
  dimensions: { width: number; height: number },
): Promise<string> {
  if (overlay === "none") {
    if (inputPath !== outputPath) {
      await fs.copyFile(inputPath, outputPath);
    }
    return outputPath;
  }

  const args = buildVideoOverlayArgs(inputPath, outputPath, overlay, dimensions);
  await runFfmpeg(args);
  return outputPath;
}

export async function applyOverlaysVideo(
  inputPath: string,
  outputPath: string,
  overlays: OverlayEffect[],
  dimensions: { width: number; height: number },
): Promise<string> {
  const effective = overlays.filter((o) => o !== "none");
  if (effective.length === 0) {
    if (inputPath !== outputPath) {
      await fs.copyFile(inputPath, outputPath);
    }
    return outputPath;
  }

  const dir = path.dirname(outputPath);
  let currentInput = inputPath;

  for (let i = 0; i < effective.length; i++) {
    const isLast = i === effective.length - 1;
    const currentOutput = isLast
      ? outputPath
      : path.join(dir, `_overlay_temp_${i}_${path.basename(outputPath)}`);

    await applyOverlayVideo(currentInput, currentOutput, effective[i], dimensions);

    if (i > 0 && currentInput !== inputPath) {
      await fs.unlink(currentInput).catch(() => {});
    }

    currentInput = currentOutput;
  }

  return outputPath;
}

function buildOverlayArgs(
  inputPath: string,
  outputPath: string,
  overlay: OverlayEffect,
  dims: { width: number; height: number },
): string[] {
  switch (overlay) {
    case "film_grain":
      return [
        "-y", "-i", inputPath,
        "-vf", "noise=c0s=8:c0f=u+t",
        "-q:v", "2",
        outputPath,
      ];

    case "vignette":
      return [
        "-y", "-i", inputPath,
        "-vf", "vignette=PI/4",
        "-q:v", "2",
        outputPath,
      ];

    case "light_leak": {
      const filterComplex = [
        `color=c=0xFF8C00:s=${dims.width}x${dims.height}:d=1[warm]`,
        `[warm]format=rgba,geq=r='r(X,Y)':g='g(X,Y)':b='b(X,Y)':a='clip(255*(1.0-X/${dims.width}),0,255)'[gradient]`,
        `[0:v][gradient]blend=all_mode=addition:all_opacity=0.3`,
      ].join(";");

      return [
        "-y", "-i", inputPath,
        "-filter_complex", filterComplex,
        "-frames:v", "1",
        "-update", "1",
        "-q:v", "2",
        outputPath,
      ];
    }

    case "letterbox": {
      const contentHeight = Math.round(dims.width * (9 / 16));
      const barHeight = Math.round((dims.height - contentHeight) / 2);

      const filterComplex = [
        `[0:v]scale=${dims.width}:${contentHeight}:force_original_aspect_ratio=decrease[scaled]`,
        `[scaled]pad=${dims.width}:${dims.height}:0:${barHeight}:black`,
      ].join(";");

      return [
        "-y", "-i", inputPath,
        "-filter_complex", filterComplex,
        "-q:v", "2",
        outputPath,
      ];
    }

    default:
      return ["-y", "-i", inputPath, "-q:v", "2", outputPath];
  }
}

function buildVideoOverlayArgs(
  inputPath: string,
  outputPath: string,
  overlay: OverlayEffect,
  dims: { width: number; height: number },
): string[] {
  const videoEnc = ["-c:v", "libx264", "-preset", "fast", "-crf", "18", "-c:a", "copy"];

  switch (overlay) {
    case "film_grain":
      return [
        "-y", "-i", inputPath,
        "-vf", "noise=c0s=8:c0f=u+t",
        ...videoEnc,
        outputPath,
      ];

    case "vignette":
      return [
        "-y", "-i", inputPath,
        "-vf", "vignette=PI/4",
        ...videoEnc,
        outputPath,
      ];

    case "light_leak": {
      const filterComplex = [
        `color=c=0xFF8C00:s=${dims.width}x${dims.height}[warm]`,
        `[warm]format=rgba,geq=r='r(X,Y)':g='g(X,Y)':b='b(X,Y)':a='clip(255*(1.0-X/${dims.width}),0,255)'[gradient]`,
        `[0:v][gradient]blend=all_mode=addition:all_opacity=0.3:shortest=1`,
      ].join(";");

      return [
        "-y", "-i", inputPath,
        "-filter_complex", filterComplex,
        ...videoEnc,
        outputPath,
      ];
    }

    case "letterbox": {
      const contentHeight = Math.round(dims.width * (9 / 16));
      const barHeight = Math.round((dims.height - contentHeight) / 2);

      const filterComplex = [
        `[0:v]scale=${dims.width}:${contentHeight}:force_original_aspect_ratio=decrease[scaled]`,
        `[scaled]pad=${dims.width}:${dims.height}:0:${barHeight}:black`,
      ].join(";");

      return [
        "-y", "-i", inputPath,
        "-filter_complex", filterComplex,
        ...videoEnc,
        outputPath,
      ];
    }

    default:
      return ["-y", "-i", inputPath, ...videoEnc, outputPath];
  }
}
