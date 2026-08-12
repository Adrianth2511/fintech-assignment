"use strict";
/**
 * GET /api/events — Server-Sent Events endpoint
 *
 * Browsers connect here and receive push notifications when BSE data is updated.
 * The event payload is minimal (just a notification) — the browser then
 * refetches whatever data it needs. We never push the full dataset.
 *
 * Reconnect: browsers auto-reconnect on disconnect. We send a heartbeat
 * every 30 seconds to keep the connection alive through proxies/firewalls.
 */
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const node_crypto_1 = require("node:crypto");
const sse_1 = require("../sse");
const router = (0, express_1.Router)();
router.get("/", (req, res) => {
    const clientId = (0, node_crypto_1.randomUUID)();
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no"); // disable nginx proxy buffering
    // Send initial connected event
    res.write(`data: ${JSON.stringify({ type: "CONNECTED", clientId, timestamp: new Date().toISOString() })}\n\n`);
    (0, sse_1.addSseClient)(clientId, res);
    console.log(`[SSE] Client ${clientId} connected (total: ${(0, sse_1.getSseClientCount)()})`);
    // Heartbeat every 30s — keeps connection alive through load balancers
    const heartbeat = setInterval(() => {
        try {
            res.write(`data: ${JSON.stringify({ type: "HEARTBEAT", timestamp: new Date().toISOString() })}\n\n`);
        }
        catch {
            clearInterval(heartbeat);
        }
    }, 30000);
    req.on("close", () => {
        clearInterval(heartbeat);
        (0, sse_1.removeSseClient)(clientId);
        console.log(`[SSE] Client ${clientId} disconnected`);
    });
});
exports.default = router;
