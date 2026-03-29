import { startServer } from "./server.js";
import { startWorker } from "./worker.js";
import { close as closeDb } from "./db.js";
import { renderQueue } from "./queue.js";

async function main() {
  const worker = startWorker();
  const server = await startServer();

  async function shutdown() {
    console.log("\nShutting down...");
    await worker.close();
    await server.close();
    await renderQueue.close();
    closeDb();
    process.exit(0);
  }

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch((err) => {
  console.error("Failed to start:", err);
  process.exit(1);
});
