import fs from "node:fs";
import path from "node:path";

export const config = {
  port: Number(process.env.PORT ?? 3000),
  redisUrl: process.env.REDIS_URL ?? "redis://localhost:6379",
  storageDir: path.resolve(process.env.STORAGE_DIR ?? "./storage"),
  ollamaUrl: process.env.REELFORGE_OLLAMA_URL ?? "http://localhost:11434",
};

fs.mkdirSync(config.storageDir, { recursive: true });
