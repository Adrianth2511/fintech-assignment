"use strict";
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
Object.defineProperty(exports, "__esModule", { value: true });
exports.addSseClient = addSseClient;
exports.removeSseClient = removeSseClient;
exports.broadcastEvent = broadcastEvent;
exports.getSseClientCount = getSseClientCount;
const clients = new Map();
function addSseClient(id, res) {
    clients.set(id, { id, res });
}
function removeSseClient(id) {
    clients.delete(id);
}
function broadcastEvent(event) {
    const payload = `data: ${JSON.stringify(event)}\n\n`;
    for (const client of clients.values()) {
        try {
            client.res.write(payload);
        }
        catch {
            // Client disconnected — will be cleaned up on 'close'
            clients.delete(client.id);
        }
    }
    console.log(`[SSE] Broadcast to ${clients.size} clients: ${event.type}`);
}
function getSseClientCount() {
    return clients.size;
}
