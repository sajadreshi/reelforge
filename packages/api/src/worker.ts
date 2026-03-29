import fs from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { Worker, type Job } from "bullmq";
import {
  generatePlan,
  processAssets,
  renderVideo,
} from "@reelforge/core";
import { createRedisConnection } from "./queue.js";
import { updateJob } from "./db.js";
import { config } from "./config.js";

export interface RenderJobData {
  jobId: string;
  assetsDir: string;
  prompt: string;
  template?: string;
}

const IMAGE_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp"]);

async function scanAssets(dir: string): Promise<string[]> {
  const entries = await fs.readdir(dir);
  return entries
    .filter((f) => IMAGE_EXTENSIONS.has(path.extname(f).toLowerCase()))
    .sort();
}

async function processRenderJob(job: Job<RenderJobData>): Promise<void> {
  const { jobId, assetsDir, prompt, template } = job.data;
  const outputPath = path.join(
    config.storageDir,
    "jobs",
    jobId,
    "output.mp4",
  );

  let processedDir: string | undefined;

  try {
    // --- Planning ---
    updateJob(jobId, { status: "planning" });
    await job.updateProgress(0);

    const assets = await scanAssets(assetsDir);
    if (assets.length === 0) {
      throw new Error(`No images found in ${assetsDir}`);
    }

    const plan = await generatePlan(assets, prompt, { template });

    updateJob(jobId, {
      status: "rendering",
      plan: JSON.stringify(plan),
    });

    // --- Rendering ---
    processedDir = await fs.mkdtemp(
      path.join(os.tmpdir(), "reelforge-worker-"),
    );
    await processAssets(assetsDir, processedDir, { aspectRatio: "9:16" });

    let lastPct = 0;
    await renderVideo(plan, processedDir, outputPath, (progress) => {
      const pct = Math.round(progress * 100);
      if (pct - lastPct >= 5) {
        lastPct = pct;
        updateJob(jobId, { progress: pct });
        job.updateProgress(pct).catch(() => {});
      }
    });

    updateJob(jobId, {
      status: "completed",
      progress: 100,
      completed_at: new Date().toISOString(),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    updateJob(jobId, {
      status: "failed",
      error: message,
      completed_at: new Date().toISOString(),
    });
    throw err;
  } finally {
    if (processedDir) {
      await fs.rm(processedDir, { recursive: true, force: true }).catch(() => {});
    }
  }
}

export function startWorker(): Worker<RenderJobData> {
  const worker = new Worker<RenderJobData>(
    "render",
    processRenderJob,
    {
      connection: createRedisConnection(),
      concurrency: 1,
    },
  );

  worker.on("completed", (job) => {
    console.log(`Job ${job.data.jobId} completed`);
  });

  worker.on("failed", (job, err) => {
    console.error(`Job ${job?.data.jobId} failed:`, err.message);
  });

  console.log("Worker started, listening on 'render' queue");
  return worker;
}
