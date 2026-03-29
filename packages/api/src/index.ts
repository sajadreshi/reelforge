import Fastify from "fastify";

const server = Fastify({ logger: true });

server.get("/health", async () => {
  return { status: "ok" };
});

server.post("/render", async (_request, reply) => {
  // TODO: accept RenderPlan, enqueue job via BullMQ
  return reply.status(501).send({ error: "Not implemented" });
});

async function start() {
  try {
    await server.listen({ port: 3001, host: "0.0.0.0" });
  } catch (err) {
    server.log.error(err);
    process.exit(1);
  }
}

start();
