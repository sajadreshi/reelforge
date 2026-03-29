import { Redis } from "ioredis";
import { Queue } from "bullmq";
import { config } from "./config.js";

export function createRedisConnection(): Redis {
  return new Redis(config.redisUrl, { maxRetriesPerRequest: null });
}

export const renderQueue = new Queue("render", {
  connection: createRedisConnection(),
});
