import path from "node:path";
import sharp from "sharp";
import type { RenderPlan } from "./types.js";

export async function preprocessImages(
  inputDir: string,
  plan: RenderPlan,
  outputDir: string,
): Promise<RenderPlan> {
  const updatedClips = await Promise.all(
    plan.clips.map(async (clip, i) => {
      const inputPath = path.resolve(inputDir, clip.imageFile);
      const outputFilename = `slide_${String(i).padStart(3, "0")}.png`;
      const outputPath = path.join(outputDir, outputFilename);

      await sharp(inputPath)
        .resize(plan.width, plan.height, { fit: "cover" })
        .png()
        .toFile(outputPath);

      return { ...clip, imageFile: outputPath };
    }),
  );

  return { ...plan, clips: updatedClips };
}
