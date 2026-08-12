/**
 * Admin routes — restricted to MANAGEMENT role
 *
 * POST /api/admin/sync      — Trigger a BSE synchronization
 * GET  /api/admin/sync-runs — Recent sync run history
 *
 * The sync is triggered by forwarding a request to the sync-worker service.
 * The HTTP response returns immediately with { status: "STARTED", syncRunId }.
 * The actual sync happens asynchronously in the sync-worker process.
 *
 * POST /api/internal/notify — Called by sync-worker to broadcast SSE events.
 * This is an internal endpoint, not exposed to the browser.
 */

import { Router, Request, Response } from "express";
import https from "https";
import http from "http";
import { authenticate, requireManagement } from "../middleware/auth";
import { broadcastEvent } from "../sse";
import prisma from "../db";

const router = Router();

const SYNC_WORKER_URL = process.env.SYNC_WORKER_URL || "http://localhost:4002";

// Trigger sync — management only
router.post("/sync", authenticate, requireManagement, async (_req: Request, res: Response) => {
  try {
    // Forward trigger to sync-worker
    const protocol = SYNC_WORKER_URL.startsWith("https") ? https : http;
    const workerUrl = new URL("/trigger", SYNC_WORKER_URL);

    const workerReq = protocol.request(
      {
        hostname: workerUrl.hostname,
        port: workerUrl.port,
        path: workerUrl.pathname,
        method: "POST",
        headers: { "Content-Type": "application/json", "Content-Length": "0" },
      },
      (workerRes) => {
        let body = "";
        workerRes.on("data", (chunk) => (body += chunk));
        workerRes.on("end", () => {
          try {
            const data = JSON.parse(body);
            res.status(workerRes.statusCode || 200).json(data);
          } catch {
            res.status(500).json({ error: "WORKER_RESPONSE_PARSE_ERROR" });
          }
        });
      }
    );

    workerReq.on("error", (err) => {
      console.error("[Admin] Sync worker unreachable:", err.message);
      res.status(503).json({ error: "SYNC_WORKER_UNAVAILABLE", message: err.message });
    });

    workerReq.setTimeout(5000, () => {
      workerReq.destroy();
      res.status(504).json({ error: "SYNC_WORKER_TIMEOUT" });
    });

    workerReq.end();
  } catch (err) {
    console.error("[Admin] /sync error:", err);
    res.status(500).json({ error: "INTERNAL_ERROR" });
  }
});

// Sync run history
router.get("/sync-runs", authenticate, requireManagement, async (req: Request, res: Response) => {
  try {
    const limit = Math.min(50, parseInt(String(req.query.limit || "20"), 10));
    const runs = await prisma.syncRun.findMany({
      orderBy: { startedAt: "desc" },
      take: limit,
    });
    res.json({ runs });
  } catch (err) {
    console.error("[Admin] GET /sync-runs error:", err);
    res.status(500).json({ error: "INTERNAL_ERROR" });
  }
});

// Current sync status (most recent run)
router.get("/sync-status", async (_req: Request, res: Response) => {
  try {
    const latest = await prisma.syncRun.findFirst({
      orderBy: { startedAt: "desc" },
    });
    res.json({ syncRun: latest });
  } catch (err) {
    console.error("[Admin] GET /sync-status error:", err);
    res.status(500).json({ error: "INTERNAL_ERROR" });
  }
});

export default router;
