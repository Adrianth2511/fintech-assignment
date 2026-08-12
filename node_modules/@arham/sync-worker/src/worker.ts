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

import express from "express";
import fetch from "node-fetch";
import { runSync } from "./syncRunner";
import { acquireLock, releaseLock, isLocked, getLockHolder } from "./lock";
import { config } from "./config";

const app = express();
app.use(express.json());

// Health check
app.get("/health", (_req, res) => {
  res.json({ status: "ok", service: "sync-worker", locked: isLocked(), lockHolder: getLockHolder() });
});

// Status
app.get("/status", (_req, res) => {
  res.json({
    isRunning: isLocked(),
    currentSyncRunId: getLockHolder(),
  });
});

// Manual/admin sync trigger
app.post("/trigger", async (_req, res) => {
  if (isLocked()) {
    res.status(409).json({
      status: "ALREADY_RUNNING",
      syncRunId: getLockHolder(),
      message: "A sync is already in progress. Please wait for it to complete.",
    });
    return;
  }

  // Return immediately — sync happens in background
  res.json({ status: "STARTED", message: "Sync started in background" });

  // Run sync asynchronously (fire and forget from HTTP perspective)
  setImmediate(async () => {
    const syncRunId = `pending-${Date.now()}`;
    const acquired = acquireLock(syncRunId);
    if (!acquired) return; // race condition guard

    try {
      const result = await runSync("admin-api");

      // Re-acquire correct syncRunId after creation
      console.log(`[Worker] Sync complete: ${result.status}`);

      // Notify backend to push SSE event to browsers
      if (result.status === "SUCCESS") {
        await notifyBackend(result.syncRunId, "DATA_UPDATED");
      } else {
        await notifyBackend(result.syncRunId, "SYNC_FAILED", result.errorMessage);
      }
    } catch (err) {
      console.error("[Worker] Unexpected sync error:", err);
    } finally {
      releaseLock(syncRunId);
    }
  });
});

async function notifyBackend(
  syncRunId: string,
  type: "DATA_UPDATED" | "SYNC_FAILED",
  message?: string
): Promise<void> {
  try {
    const payload = {
      type,
      syncRunId,
      timestamp: new Date().toISOString(),
      message,
    };
    await fetch(`${config.backendUrl}/api/internal/notify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    console.log(`[Worker] Notified backend: ${type}`);
  } catch (err) {
    console.error("[Worker] Failed to notify backend:", (err as Error).message);
    // Non-critical — SSE notification is best-effort
  }
}

export default app;
