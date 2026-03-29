import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { pipeline } from "node:stream/promises";
import type { FastifyInstance } from "fastify";
import { createJob, getJob, updateJob, deleteJob } from "./db.js";
import { renderQueue } from "./queue.js";
import { config } from "./config.js";
import type { RenderJobData } from "./worker.js";

export async function registerRoutes(app: FastifyInstance): Promise<void> {
  // --- POST /api/render ---
  app.post("/api/render", async (request, reply) => {
    const jobId = crypto.randomUUID();
    const assetsDir = path.join(config.storageDir, "jobs", jobId, "assets");
    await fsp.mkdir(assetsDir, { recursive: true });

    let prompt = "";
    let template: string | undefined;
    const files: string[] = [];

    const parts = request.parts();
    for await (const part of parts) {
      if (part.type === "file") {
        const safeName = path.basename(part.filename);
        const dest = path.join(assetsDir, safeName);
        await pipeline(part.file, fs.createWriteStream(dest));
        files.push(safeName);
      } else {
        if (part.fieldname === "prompt") prompt = part.value as string;
        if (part.fieldname === "template") template = part.value as string;
      }
    }

    if (!prompt) {
      await fsp.rm(path.join(config.storageDir, "jobs", jobId), {
        recursive: true,
        force: true,
      });
      return reply.status(400).send({ error: '"prompt" field is required' });
    }

    if (files.length === 0) {
      await fsp.rm(path.join(config.storageDir, "jobs", jobId), {
        recursive: true,
        force: true,
      });
      return reply
        .status(400)
        .send({ error: "At least one image file is required" });
    }

    createJob(jobId, prompt, template);

    const jobData: RenderJobData = {
      jobId,
      assetsDir,
      prompt,
      template,
    };
    await renderQueue.add("render", jobData, { jobId });

    return reply.status(202).send({ jobId, status: "queued" });
  });

  // --- GET /api/render/:jobId ---
  app.get<{ Params: { jobId: string } }>(
    "/api/render/:jobId",
    async (request, reply) => {
      const job = getJob(request.params.jobId);
      if (!job) {
        return reply.status(404).send({ error: "Job not found" });
      }

      const result: Record<string, unknown> = {
        jobId: job.id,
        status: job.status,
      };

      if (job.progress > 0) result.progress = job.progress;
      if (job.plan) result.plan = JSON.parse(job.plan);
      if (job.error) result.error = job.error;
      if (job.status === "completed") {
        result.outputUrl = `/api/render/${job.id}/download`;
      }

      return reply.send(result);
    },
  );

  // --- GET /api/render/:jobId/download ---
  app.get<{ Params: { jobId: string } }>(
    "/api/render/:jobId/download",
    async (request, reply) => {
      const job = getJob(request.params.jobId);
      if (!job) {
        return reply.status(404).send({ error: "Job not found" });
      }
      if (job.status !== "completed") {
        return reply
          .status(409)
          .send({ error: `Job is ${job.status}, not completed` });
      }

      const filePath = path.join(
        config.storageDir,
        "jobs",
        job.id,
        "output.mp4",
      );

      try {
        await fsp.access(filePath);
      } catch {
        return reply.status(404).send({ error: "Output file not found" });
      }

      const stat = await fsp.stat(filePath);
      const stream = fs.createReadStream(filePath);

      return reply
        .type("video/mp4")
        .header(
          "Content-Disposition",
          `attachment; filename="reelforge-${job.id}.mp4"`,
        )
        .header("Content-Length", stat.size)
        .send(stream);
    },
  );

  // --- DELETE /api/render/:jobId ---
  app.delete<{ Params: { jobId: string } }>(
    "/api/render/:jobId",
    async (request, reply) => {
      const { jobId } = request.params;
      const job = getJob(jobId);
      if (!job) {
        return reply.status(404).send({ error: "Job not found" });
      }

      // Try to remove from BullMQ
      try {
        const bullJob = await renderQueue.getJob(jobId);
        if (bullJob) await bullJob.remove();
      } catch {
        // Job may be active — worker will see "failed" status
      }

      // If still active, mark failed so worker stops
      if (job.status === "queued" || job.status === "planning" || job.status === "rendering") {
        updateJob(jobId, {
          status: "failed",
          error: "Cancelled by user",
          completed_at: new Date().toISOString(),
        });
      }

      // Clean up storage
      const jobDir = path.join(config.storageDir, "jobs", jobId);
      await fsp.rm(jobDir, { recursive: true, force: true }).catch(() => {});

      deleteJob(jobId);

      return reply.send({ jobId, status: "deleted" });
    },
  );

  // --- GET /api/health ---
  app.get("/api/health", async (_request, reply) => {
    let queueStats = { waiting: 0, active: 0, completed: 0 };
    try {
      const [waiting, active, completed] = await Promise.all([
        renderQueue.getWaitingCount(),
        renderQueue.getActiveCount(),
        renderQueue.getCompletedCount(),
      ]);
      queueStats = { waiting, active, completed };
    } catch {
      // Redis may be unreachable
    }

    let ollama = false;
    try {
      const res = await fetch(`${config.ollamaUrl}/api/tags`, {
        signal: AbortSignal.timeout(2000),
      });
      ollama = res.ok;
    } catch {
      // Ollama unreachable
    }

    return reply.send({ status: "ok", queue: queueStats, ollama });
  });
}
