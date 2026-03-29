import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import type { AspectRatio, ProcessAssetsOptions } from "./types.js";

const DIMENSIONS: Record<AspectRatio, { width: number; height: number }> = {
  "9:16": { width: 1080, height: 1920 },
  "1:1": { width: 1080, height: 1080 },
  "16:9": { width: 1920, height: 1080 },
};

const IMAGE_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp"]);

export async function processAssets(
  inputDir: string,
  outputDir: string,
  options: ProcessAssetsOptions,
): Promise<string[]> {
  const { width, height } = DIMENSIONS[options.aspectRatio];

  await fs.mkdir(outputDir, { recursive: true });

  const entries = await fs.readdir(inputDir);
  const imageFiles = entries
    .filter((f) => IMAGE_EXTENSIONS.has(path.extname(f).toLowerCase()))
    .sort();

  const processed: string[] = [];

  for (const file of imageFiles) {
    const inputPath = path.join(inputDir, file);
    const baseName = path.parse(file).name;
    const outputFilename = `${baseName}.jpg`;
    const outputPath = path.join(outputDir, outputFilename);

    await sharp(inputPath)
      .resize(width, height, { fit: "cover", position: "attention" })
      .jpeg({ quality: 90 })
      .toFile(outputPath);

    processed.push(outputPath);
  }

  return processed;
}
