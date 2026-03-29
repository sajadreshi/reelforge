import fs from "node:fs/promises";
import { runFfmpeg } from "./ffmpeg.js";
import type { ColorGrade } from "./types.js";

const COLOR_GRADE_FILTERS: Record<Exclude<ColorGrade, "default">, string> = {
  energetic:
    "eq=contrast=1.3:saturation=1.4:brightness=0.05,curves=m='0/0.05 0.5/0.5 1/1'",
  cinematic:
    "colorbalance=rs=0.05:gs=-0.05:bs=-0.1:rm=0.1:gm=0.0:bm=-0.1,eq=saturation=0.75:contrast=1.15",
  minimal:
    "eq=brightness=0.08:saturation=0.8:contrast=1.05,curves=m='0/0.06 0.5/0.5 1/1'",
  trending:
    "eq=saturation=1.5:contrast=1.4,colorbalance=rs=0.1:gs=0.05:bs=-0.05",
  story:
    "eq=saturation=0.85:contrast=1.1:brightness=0.03,colorbalance=rs=0.08:gs=0.04:bs=-0.03",
};

export async function applyColorGrade(
  inputPath: string,
  outputPath: string,
  grade: ColorGrade,
): Promise<string> {
  if (grade === "default") {
    if (inputPath !== outputPath) {
      await fs.copyFile(inputPath, outputPath);
    }
    return outputPath;
  }

  const filter = COLOR_GRADE_FILTERS[grade];

  await runFfmpeg([
    "-y",
    "-i", inputPath,
    "-vf", filter,
    "-q:v", "2",
    outputPath,
  ]);

  return outputPath;
}

export async function applyColorGradeVideo(
  inputPath: string,
  outputPath: string,
  grade: ColorGrade,
): Promise<string> {
  if (grade === "default") {
    if (inputPath !== outputPath) {
      await fs.copyFile(inputPath, outputPath);
    }
    return outputPath;
  }

  const filter = COLOR_GRADE_FILTERS[grade];

  await runFfmpeg([
    "-y",
    "-i", inputPath,
    "-vf", filter,
    "-c:v", "libx264",
    "-preset", "fast",
    "-crf", "18",
    "-c:a", "copy",
    outputPath,
  ]);

  return outputPath;
}
