"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.config = void 0;
const dotenv_1 = __importDefault(require("dotenv"));
dotenv_1.default.config();
exports.config = {
    bseUrl: process.env.BSE_URL || "http://localhost:4001",
    backendUrl: process.env.BACKEND_URL || "http://localhost:4000",
    databaseUrl: process.env.DATABASE_URL || "",
    workerPort: parseInt(process.env.WORKER_PORT || "4002", 10),
    // Timeout for each individual BSE HTTP request (30 seconds per requirement)
    bseTimeoutMs: parseInt(process.env.BSE_TIMEOUT_MS || "30000", 10),
    // Retry configuration
    maxRetries: parseInt(process.env.SYNC_MAX_RETRIES || "3", 10),
    retryBaseMs: parseInt(process.env.SYNC_RETRY_BASE_MS || "1000", 10),
    // Batch size for DB upserts (keeps memory usage bounded)
    dbBatchSize: parseInt(process.env.DB_BATCH_SIZE || "500", 10),
};
