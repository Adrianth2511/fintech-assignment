import app from "./worker";
import { config } from "./config";
import prisma from "./db";

app.listen(config.workerPort, () => {
  console.log(`[Worker] Sync worker listening on port ${config.workerPort}`);
  console.log(`[Worker] BSE URL: ${config.bseUrl}`);
  console.log(`[Worker] Backend URL: ${config.backendUrl}`);
  console.log(`[Worker] BSE timeout: ${config.bseTimeoutMs}ms`);
  console.log(`[Worker] Max retries: ${config.maxRetries}`);
});

// Graceful shutdown
process.on("SIGTERM", async () => {
  console.log("[Worker] SIGTERM received — shutting down gracefully");
  await prisma.$disconnect();
  process.exit(0);
});

process.on("SIGINT", async () => {
  console.log("[Worker] SIGINT received — shutting down");
  await prisma.$disconnect();
  process.exit(0);
});
