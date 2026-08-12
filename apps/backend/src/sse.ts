/**
 * SSE manager — maintains a set of connected clients and broadcasts events.
 *
 * Architecture note:
 *  - The sync-worker signals the backend via an HTTP POST to /api/internal/notify.
 *  - The backend then broadcasts the SSE event to all connected browser clients.
 *  - This keeps the SSE connection stateless w.r.t. the sync-worker.
 *
 * For multi-instance backends, replace this in-memory map with Redis pub/sub.
 */

import { Response } from "express";
import { SseEvent } from "@arham/shared";

type SseClient = {
  id: string;
  res: Response;
};

const clients = new Map<string, SseClient>();

export function addSseClient(id: string, res: Response): void {
  clients.set(id, { id, res });
}

export function removeSseClient(id: string): void {
  clients.delete(id);
}

export function broadcastEvent(event: SseEvent): void {
  const payload = `data: ${JSON.stringify(event)}\n\n`;
  for (const client of clients.values()) {
    try {
      client.res.write(payload);
    } catch {
      // Client disconnected — will be cleaned up on 'close'
      clients.delete(client.id);
    }
  }
  console.log(`[SSE] Broadcast to ${clients.size} clients: ${event.type}`);
}

export function getSseClientCount(): number {
  return clients.size;
}
