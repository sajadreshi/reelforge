#!/usr/bin/env node
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { Command } from "commander";
import { processAssets } from "./process-assets.js";
import { renderVideo } from "./render.js";
import { generatePlan, OllamaError } from "./planner.js";
import { RenderPlanSchema } from "./schema.js";
import type { RenderPlan } from "./types.js";

const IMAGE_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp"]);

async function scanAssets(dir: string): Promise<string[]> {
  const entries = await fs.readdir(dir);
  return entries
    .filter((f) => IMAGE_EXTENSIONS.has(path.extname(f).toLowerCase()))
    .sort();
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
    await processAssets(assetsDir, processedDir, { aspectRatio: "9:16" });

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
  .description("Generate MP4 reels from images and a render plan")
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
        const assets = await scanAssets(assetsDir);
        if (assets.length === 0) {
          console.error(
            `No images found in ${assetsDir} (supported: jpg, png, webp)`,
          );
          process.exit(1);
        }
        console.log(`Found ${assets.length} images: ${assets.join(", ")}`);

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

program.parse();
