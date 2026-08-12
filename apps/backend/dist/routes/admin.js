"use strict";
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
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const https_1 = __importDefault(require("https"));
const http_1 = __importDefault(require("http"));
const auth_1 = require("../middleware/auth");
const db_1 = __importDefault(require("../db"));
const router = (0, express_1.Router)();
const SYNC_WORKER_URL = process.env.SYNC_WORKER_URL || "http://localhost:4002";
// Trigger sync — management only
router.post("/sync", auth_1.authenticate, auth_1.requireManagement, async (_req, res) => {
    try {
        // Forward trigger to sync-worker
        const protocol = SYNC_WORKER_URL.startsWith("https") ? https_1.default : http_1.default;
        const workerUrl = new URL("/trigger", SYNC_WORKER_URL);
        const workerReq = protocol.request({
            hostname: workerUrl.hostname,
            port: workerUrl.port,
            path: workerUrl.pathname,
            method: "POST",
            headers: { "Content-Type": "application/json", "Content-Length": "0" },
        }, (workerRes) => {
            let body = "";
            workerRes.on("data", (chunk) => (body += chunk));
            workerRes.on("end", () => {
                try {
                    const data = JSON.parse(body);
                    res.status(workerRes.statusCode || 200).json(data);
                }
                catch {
                    res.status(500).json({ error: "WORKER_RESPONSE_PARSE_ERROR" });
                }
            });
        });
        workerReq.on("error", (err) => {
            console.error("[Admin] Sync worker unreachable:", err.message);
            res.status(503).json({ error: "SYNC_WORKER_UNAVAILABLE", message: err.message });
        });
        workerReq.setTimeout(5000, () => {
            workerReq.destroy();
            res.status(504).json({ error: "SYNC_WORKER_TIMEOUT" });
        });
        workerReq.end();
    }
    catch (err) {
        console.error("[Admin] /sync error:", err);
        res.status(500).json({ error: "INTERNAL_ERROR" });
    }
});
// Sync run history
router.get("/sync-runs", auth_1.authenticate, auth_1.requireManagement, async (req, res) => {
    try {
        const limit = Math.min(50, parseInt(String(req.query.limit || "20"), 10));
        const runs = await db_1.default.syncRun.findMany({
            orderBy: { startedAt: "desc" },
            take: limit,
        });
        res.json({ runs });
    }
    catch (err) {
        console.error("[Admin] GET /sync-runs error:", err);
        res.status(500).json({ error: "INTERNAL_ERROR" });
    }
});
// Current sync status (most recent run)
router.get("/sync-status", async (_req, res) => {
    try {
        const latest = await db_1.default.syncRun.findFirst({
            orderBy: { startedAt: "desc" },
        });
        res.json({ syncRun: latest });
    }
    catch (err) {
        console.error("[Admin] GET /sync-status error:", err);
        res.status(500).json({ error: "INTERNAL_ERROR" });
    }
});
exports.default = router;
