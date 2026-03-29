import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import type { AspectRatio, ProcessAssetsOptions } from "./types.js";
import { applyColorGrade, applyColorGradeVideo } from "./color-grading.js";
import { applyOverlays, applyOverlaysVideo } from "./overlays.js";
import { runFfmpeg, FfmpegError } from "./ffmpeg.js";
import { probeAsset } from "./probe.js";
import { IMAGE_EXTENSIONS, VIDEO_EXTENSIONS } from "./probe.js";

const DIMENSIONS: Record<AspectRatio, { width: number; height: number }> = {
  "9:16": { width: 1080, height: 1920 },
  "1:1": { width: 1080, height: 1080 },
  "16:9": { width: 1920, height: 1080 },
};

export async function processAssets(
  inputDir: string,
  outputDir: string,
  options: ProcessAssetsOptions,
): Promise<string[]> {
  const { width, height } = DIMENSIONS[options.aspectRatio];
  const colorGrade = options.colorGrade ?? "default";
  const overlays = options.overlays ?? [];
  const maxClipDuration = options.maxClipDuration ?? 10;

  await fs.mkdir(outputDir, { recursive: true });

  const entries = await fs.readdir(inputDir);
  const assetFiles = entries
    .filter((f) => {
      const ext = path.extname(f).toLowerCase();
      return IMAGE_EXTENSIONS.has(ext) || VIDEO_EXTENSIONS.has(ext);
    })
    .sort();

  const processed: string[] = [];
  const needsGrading = colorGrade !== "default";
  const needsOverlays =
    overlays.length > 0 && overlays.some((o) => o !== "none");

  for (const file of assetFiles) {
    const inputPath = path.join(inputDir, file);
    const ext = path.extname(file).toLowerCase();
    const baseName = path.parse(file).name;
    const isVideo = VIDEO_EXTENSIONS.has(ext);

    if (isVideo) {
      const outputFilename = `${baseName}.mp4`;
      const outputPath = path.join(outputDir, outputFilename);

      // Step 1: Probe for dimensions and duration
      const info = await probeAsset(inputPath);
      const clipDuration = Math.min(info.duration ?? maxClipDuration, maxClipDuration);

      // Step 2: FFmpeg crop/resize + trim
      await runFfmpeg([
        "-y",
        "-i", inputPath,
        "-t", String(clipDuration),
        "-vf", `scale=${width}:${height}:force_original_aspect_ratio=increase,crop=${width}:${height}`,
        "-c:v", "libx264",
        "-preset", "fast",
        "-crf", "18",
        "-c:a", "aac",
        outputPath,
      ]);

      // Step 3: Color grading
      if (needsGrading) {
        const gradedTemp = path.join(outputDir, `_graded_${outputFilename}`);
        try {
          await applyColorGradeVideo(outputPath, gradedTemp, colorGrade);
          await fs.rename(gradedTemp, outputPath);
          console.log(`  ${file}: applied ${colorGrade} color grade`);
        } catch (err) {
          if (err instanceof FfmpegError) {
            console.warn(
              `  ${file}: color grading failed, using ungraded video: ${err.message}`,
            );
            await fs.unlink(gradedTemp).catch(() => {});
          } else {
            throw err;
          }
        }
      }

      // Step 4: Overlays
      if (needsOverlays) {
        const overlayTemp = path.join(outputDir, `_overlay_${outputFilename}`);
        try {
          await applyOverlaysVideo(outputPath, overlayTemp, overlays, {
            width,
            height,
          });
          await fs.rename(overlayTemp, outputPath);
          console.log(
            `  ${file}: applied overlays [${overlays.filter((o) => o !== "none").join(", ")}]`,
          );
        } catch (err) {
          if (err instanceof FfmpegError) {
            console.warn(
              `  ${file}: overlay failed, using video without overlays: ${err.message}`,
            );
            await fs.unlink(overlayTemp).catch(() => {});
            for (let i = 0; i < overlays.length; i++) {
              await fs
                .unlink(
                  path.join(
                    outputDir,
                    `_overlay_temp_${i}__overlay_${outputFilename}`,
                  ),
                )
                .catch(() => {});
            }
          } else {
            throw err;
          }
        }
      }

      processed.push(outputPath);
    } else {
      const outputFilename = `${baseName}.jpg`;
      const outputPath = path.join(outputDir, outputFilename);

      // Step 1: Sharp resize/crop
      await sharp(inputPath)
        .resize(width, height, { fit: "cover", position: "attention" })
        .jpeg({ quality: 90 })
        .toFile(outputPath);

      // Step 2: Color grading via FFmpeg
      if (needsGrading) {
        const gradedTemp = path.join(outputDir, `_graded_${outputFilename}`);
        try {
          await applyColorGrade(outputPath, gradedTemp, colorGrade);
          await fs.rename(gradedTemp, outputPath);
          console.log(`  ${file}: applied ${colorGrade} color grade`);
        } catch (err) {
          if (err instanceof FfmpegError) {
            console.warn(
              `  ${file}: color grading failed, using ungraded image: ${err.message}`,
            );
            await fs.unlink(gradedTemp).catch(() => {});
          } else {
            throw err;
          }
        }
      }

      // Step 3: Overlays via FFmpeg
      if (needsOverlays) {
        const overlayTemp = path.join(outputDir, `_overlay_${outputFilename}`);
        try {
          await applyOverlays(outputPath, overlayTemp, overlays, {
            width,
            height,
          });
          await fs.rename(overlayTemp, outputPath);
          console.log(
            `  ${file}: applied overlays [${overlays.filter((o) => o !== "none").join(", ")}]`,
          );
        } catch (err) {
          if (err instanceof FfmpegError) {
            console.warn(
              `  ${file}: overlay failed, using image without overlays: ${err.message}`,
            );
            await fs.unlink(overlayTemp).catch(() => {});
            for (let i = 0; i < overlays.length; i++) {
              await fs
                .unlink(
                  path.join(
                    outputDir,
                    `_overlay_temp_${i}__overlay_${outputFilename}`,
                  ),
                )
                .catch(() => {});
            }
          } else {
            throw err;
          }
        }
      }

      processed.push(outputPath);
    }
  }

  return processed;
}
