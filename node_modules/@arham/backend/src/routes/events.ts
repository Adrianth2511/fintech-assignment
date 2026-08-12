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

import { Router, Request, Response } from "express";
import { randomUUID } from "node:crypto";
import { addSseClient, removeSseClient, getSseClientCount } from "../sse";

const router = Router();

router.get("/", (req: Request, res: Response) => {
  const clientId = randomUUID();

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no"); // disable nginx proxy buffering

  // Send initial connected event
  res.write(`data: ${JSON.stringify({ type: "CONNECTED", clientId, timestamp: new Date().toISOString() })}\n\n`);

  addSseClient(clientId, res);
  console.log(`[SSE] Client ${clientId} connected (total: ${getSseClientCount()})`);

  // Heartbeat every 30s — keeps connection alive through load balancers
  const heartbeat = setInterval(() => {
    try {
      res.write(`data: ${JSON.stringify({ type: "HEARTBEAT", timestamp: new Date().toISOString() })}\n\n`);
    } catch {
      clearInterval(heartbeat);
    }
  }, 30_000);

  req.on("close", () => {
    clearInterval(heartbeat);
    removeSseClient(clientId);
    console.log(`[SSE] Client ${clientId} disconnected`);
  });
});

export default router;
