#!/usr/bin/env node
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { Command } from "commander";
import { processAssets } from "./process-assets.js";
import { renderVideo } from "./render.js";
import { generatePlan, OllamaError } from "./planner.js";
import { RenderPlanSchema } from "./schema.js";
import { resolveMood } from "./moods.js";
import { probeAssets } from "./probe.js";
import type { AssetInfo } from "./probe.js";
import type { RenderPlan, AspectRatio } from "./types.js";

function formatAssetLog(assets: AssetInfo[]): string {
  return assets
    .map((a) => {
      if (a.type === "video") {
        const dur = a.duration != null ? `, ${a.duration.toFixed(1)}s` : "";
        return `${a.filename} (video${dur})`;
      }
      return `${a.filename} (image)`;
    })
    .join(", ");
}

async function processAndRender(
  plan: RenderPlan,
  assetsDir: string,
  outputPath: string,
): Promise<void> {
  const processedDir = await fs.mkdtemp(
    path.join(os.tmpdir(), "reelforge-"),
  );

  try {
    console.log(`Processing ${plan.slides.length} slides...`);
    if (plan.colorGrade && plan.colorGrade !== "default") {
      console.log(`Color grade: ${plan.colorGrade}`);
    }
    if (plan.overlays && plan.overlays.some((o) => o !== "none")) {
      console.log(`Overlays: ${plan.overlays.filter((o) => o !== "none").join(", ")}`);
    }
    await processAssets(assetsDir, processedDir, {
      aspectRatio: "9:16",
      colorGrade: plan.colorGrade,
      overlays: plan.overlays,
    });

    console.log("Rendering video...");
    const result = await renderVideo(plan, processedDir, outputPath);

    console.log(`Done! Output: ${result}`);
  } finally {
    await fs.rm(processedDir, { recursive: true, force: true });
  }
}

const program = new Command();

program
  .name("reelforge")
  .description("Generate MP4 reels from images, videos, and a render plan")
  .version("0.1.0");

program
  .command("render")
  .description("Render a video from a manual JSON plan")
  .requiredOption("--plan <path>", "Path to render plan JSON file")
  .requiredOption("--assets <dir>", "Path to assets directory")
  .requiredOption("--output <path>", "Output MP4 file path")
  .action(async (opts: { plan: string; assets: string; output: string }) => {
    try {
      const planPath = path.resolve(opts.plan);
      const assetsDir = path.resolve(opts.assets);
      const outputPath = path.resolve(opts.output);

      console.log("Reading render plan...");
      const planJson = await fs.readFile(planPath, "utf-8");
      const raw = JSON.parse(planJson);
      const result = RenderPlanSchema.safeParse(raw);
      if (!result.success) {
        console.error("Invalid render plan:");
        for (const issue of result.error.issues) {
          console.error(`  ${issue.path.join(".")}: ${issue.message}`);
        }
        process.exit(1);
      }

      await processAndRender(result.data as RenderPlan, assetsDir, outputPath);
    } catch (err) {
      console.error("Render failed:", err);
      process.exit(1);
    }
  });

program
  .command("generate")
  .description("Use AI to plan and render a video from a prompt")
  .requiredOption("--assets <dir>", "Path to assets directory")
  .requiredOption("--prompt <text>", "Describe the video you want")
  .requiredOption("--output <path>", "Output MP4 file path")
  .option("--model <name>", "Ollama model to use")
  .action(
    async (opts: {
      assets: string;
      prompt: string;
      output: string;
      model?: string;
    }) => {
      try {
        const assetsDir = path.resolve(opts.assets);
        const outputPath = path.resolve(opts.output);

        console.log("Scanning assets...");
        const assets = await probeAssets(assetsDir);
        if (assets.length === 0) {
          console.error(
            `No assets found in ${assetsDir} (supported: jpg, png, webp, mp4, mov, webm)`,
          );
          process.exit(1);
        }
        console.log(
          `Found ${assets.length} assets: ${formatAssetLog(assets)}`,
        );

        console.log(
          `Generating plan with ${opts.model ?? process.env.REELFORGE_MODEL ?? "llama3.1:8b"}...`,
        );
        const plan = await generatePlan(assets, opts.prompt, {
          model: opts.model,
        });

        console.log("\nGenerated plan:");
        console.log(JSON.stringify(plan, null, 2));
        console.log();

        await processAndRender(plan, assetsDir, outputPath);
      } catch (err) {
        if (err instanceof OllamaError) {
          console.error(`\nOllama error: ${err.message}`);
          process.exit(1);
        }
        console.error("Generate failed:", err);
        process.exit(1);
      }
    },
  );

program
  .command("grade")
  .description(
    "Apply mood-based color grading and overlays to assets (preview only, no video render)",
  )
  .requiredOption("--assets <dir>", "Path to assets directory")
  .requiredOption(
    "--mood <mood>",
    "Mood preset: energetic, cinematic, minimal, trending, story, default",
  )
  .requiredOption("--output <dir>", "Output directory for graded assets")
  .option("--aspect <ratio>", "Aspect ratio (9:16, 1:1, 16:9)", "9:16")
  .action(
    async (opts: {
      assets: string;
      mood: string;
      output: string;
      aspect: string;
    }) => {
      try {
        const assetsDir = path.resolve(opts.assets);
        const outputDir = path.resolve(opts.output);
        const aspectRatio = opts.aspect as AspectRatio;

        const moodConfig = resolveMood(opts.mood);
        console.log(`Mood: ${opts.mood}`);
        console.log(`Color grade: ${moodConfig.colorGrade}`);
        console.log(
          `Overlays: ${moodConfig.overlays.filter((o) => o !== "none").join(", ") || "none"}`,
        );
        console.log();

        console.log("Processing assets...");
        const results = await processAssets(assetsDir, outputDir, {
          aspectRatio,
          colorGrade: moodConfig.colorGrade,
          overlays: moodConfig.overlays,
        });

        console.log(
          `\nDone! ${results.length} graded asset${results.length !== 1 ? "s" : ""} in: ${outputDir}`,
        );
        for (const p of results) {
          console.log(`  ${path.basename(p)}`);
        }
      } catch (err) {
        console.error("Grade failed:", err);
        process.exit(1);
      }
    },
  );

program.parse();
