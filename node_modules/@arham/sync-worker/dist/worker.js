"use strict";
/**
 * Sync-worker HTTP server.
 *
 * Exposes a single endpoint for triggering syncs:
 *   POST /trigger — Start a BSE synchronization (called by admin backend)
 *   GET  /status  — Current worker status
 *   GET  /health  — Health check
 *
 * The sync runs entirely in the background (Node.js event loop).
 * /trigger returns immediately with { status: "STARTED", syncRunId }.
 *
 * After a successful sync, the worker calls the backend's /api/internal/notify
 * endpoint which broadcasts a DATA_UPDATED SSE event to all connected browsers.
 *
 * Design:
 *   Trigger mechanism is a simple HTTP call in this demo.
 *   To replace with a message queue (SQS, RabbitMQ, Kafka):
 *   — Replace the HTTP server with the queue consumer.
 *   — The core runSync() function stays unchanged.
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const node_fetch_1 = __importDefault(require("node-fetch"));
const syncRunner_1 = require("./syncRunner");
const lock_1 = require("./lock");
const config_1 = require("./config");
const app = (0, express_1.default)();
app.use(express_1.default.json());
// Health check
app.get("/health", (_req, res) => {
    res.json({ status: "ok", service: "sync-worker", locked: (0, lock_1.isLocked)(), lockHolder: (0, lock_1.getLockHolder)() });
});
// Status
app.get("/status", (_req, res) => {
    res.json({
        isRunning: (0, lock_1.isLocked)(),
        currentSyncRunId: (0, lock_1.getLockHolder)(),
    });
});
// Manual/admin sync trigger
app.post("/trigger", async (_req, res) => {
    if ((0, lock_1.isLocked)()) {
        res.status(409).json({
            status: "ALREADY_RUNNING",
            syncRunId: (0, lock_1.getLockHolder)(),
            message: "A sync is already in progress. Please wait for it to complete.",
        });
        return;
    }
    // Return immediately — sync happens in background
    res.json({ status: "STARTED", message: "Sync started in background" });
    // Run sync asynchronously (fire and forget from HTTP perspective)
    setImmediate(async () => {
        const syncRunId = `pending-${Date.now()}`;
        const acquired = (0, lock_1.acquireLock)(syncRunId);
        if (!acquired)
            return; // race condition guard
        try {
            const result = await (0, syncRunner_1.runSync)("admin-api");
            // Re-acquire correct syncRunId after creation
            console.log(`[Worker] Sync complete: ${result.status}`);
            // Notify backend to push SSE event to browsers
            if (result.status === "SUCCESS") {
                await notifyBackend(result.syncRunId, "DATA_UPDATED");
            }
            else {
                await notifyBackend(result.syncRunId, "SYNC_FAILED", result.errorMessage);
            }
        }
        catch (err) {
            console.error("[Worker] Unexpected sync error:", err);
        }
        finally {
            (0, lock_1.releaseLock)(syncRunId);
        }
    });
});
async function notifyBackend(syncRunId, type, message) {
    try {
        const payload = {
            type,
            syncRunId,
            timestamp: new Date().toISOString(),
            message,
        };
        await (0, node_fetch_1.default)(`${config_1.config.backendUrl}/api/internal/notify`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
        });
        console.log(`[Worker] Notified backend: ${type}`);
    }
    catch (err) {
        console.error("[Worker] Failed to notify backend:", err.message);
        // Non-critical — SSE notification is best-effort
    }
}
exports.default = app;
