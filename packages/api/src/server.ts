import Fastify from "fastify";
import cors from "@fastify/cors";
import multipart from "@fastify/multipart";
import { registerRoutes } from "./routes.js";
import { config } from "./config.js";

export async function createServer() {
  const app = Fastify({ logger: true });

  await app.register(cors, { origin: true });

  await app.register(multipart, {
    limits: {
      fileSize: 50 * 1024 * 1024, // 50 MB per file
      files: 50,
    },
  });

  await registerRoutes(app);

  return app;
}

export async function startServer() {
  const app = await createServer();

  await app.listen({ port: config.port, host: "0.0.0.0" });
  console.log(`API server listening on port ${config.port}`);

  return app;
}
