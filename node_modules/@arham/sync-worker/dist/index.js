"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const worker_1 = __importDefault(require("./worker"));
const config_1 = require("./config");
const db_1 = __importDefault(require("./db"));
worker_1.default.listen(config_1.config.workerPort, () => {
    console.log(`[Worker] Sync worker listening on port ${config_1.config.workerPort}`);
    console.log(`[Worker] BSE URL: ${config_1.config.bseUrl}`);
    console.log(`[Worker] Backend URL: ${config_1.config.backendUrl}`);
    console.log(`[Worker] BSE timeout: ${config_1.config.bseTimeoutMs}ms`);
    console.log(`[Worker] Max retries: ${config_1.config.maxRetries}`);
});
// Graceful shutdown
process.on("SIGTERM", async () => {
    console.log("[Worker] SIGTERM received — shutting down gracefully");
    await db_1.default.$disconnect();
    process.exit(0);
});
process.on("SIGINT", async () => {
    console.log("[Worker] SIGINT received — shutting down");
    await db_1.default.$disconnect();
    process.exit(0);
});
