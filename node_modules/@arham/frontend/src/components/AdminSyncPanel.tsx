import React, { useState, useEffect } from "react";
import { api } from "../api/client";
import { useSse } from "../context/SseContext";
import { SyncRunInfo, SseEvent } from "@arham/shared";

export default function AdminSyncPanel() {
  const { subscribe } = useSse();
  const [syncRun, setSyncRun] = useState<SyncRunInfo | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Fetch initial status
  useEffect(() => {
    async function loadStatus() {
      try {
        const resp = await api.get<{ syncRun: SyncRunInfo | null }>("/api/admin/sync-status");
        if (resp.syncRun) setSyncRun(resp.syncRun);
      } catch (err: unknown) {
        console.error("Failed to load sync status:", err);
      }
    }
    loadStatus();
  }, []);

  // Listen for SSE updates to sync status
  useEffect(() => {
    const unsub = subscribe((event: SseEvent) => {
      if (event.type === "DATA_UPDATED" || event.type === "SYNC_FAILED") {
        // Refetch status to get latest details
        api.get<{ syncRun: SyncRunInfo | null }>("/api/admin/sync-status")
          .then(resp => { if (resp.syncRun) setSyncRun(resp.syncRun); })
          .catch(() => {});
      }
    });
    return unsub;
  }, [subscribe]);

  async function handleTriggerSync() {
    setLoading(true);
    setError(null);
    try {
      await api.post("/api/admin/sync");
      // Immediately optimistic update
      setSyncRun((prev) => ({
        id: "pending...",
        startedAt: new Date().toISOString(),
        status: "RUNNING",
        attemptNumber: 1,
        recordsReceived: 0,
        recordsCommitted: 0,
        ...prev,
      }));
    } catch (err: unknown) {
      const e = err as { message?: string, error?: string };
      setError(e.message || "Failed to trigger sync");
    } finally {
      setLoading(false);
    }
  }

  const isRunning = syncRun?.status === "RUNNING";

  return (
    <div className="sync-panel">
      <div className="sync-info">
        <div className="sync-title">BSE Data Synchronization</div>
        <div className="sync-detail">
          {syncRun ? (
            <>
              Status: <span className={`badge ${
                syncRun.status === 'SUCCESS' ? 'badge-success' :
                syncRun.status === 'FAILED' ? 'badge-error' :
                syncRun.status === 'RUNNING' ? 'badge-warning' : 'badge-neutral'
              }`}>{syncRun.status}</span>
              {syncRun.completedAt && ` • Last ran: ${new Date(syncRun.completedAt).toLocaleString()}`}
              {syncRun.status === 'SUCCESS' && ` • Migrated ${syncRun.recordsCommitted} records`}
              {syncRun.status === 'FAILED' && ` • Error: ${syncRun.errorMessage}`}
            </>
          ) : (
            "No sync history available."
          )}
        </div>
        {error && <div className="mt-1" style={{ color: 'var(--error)', fontSize: 12 }}>{error}</div>}
      </div>

      <button
        id="trigger-sync-btn"
        className="btn btn-primary"
        onClick={handleTriggerSync}
        disabled={loading || isRunning}
      >
        {isRunning ? (
          <><div className="spinner" style={{width: 14, height: 14, borderWidth: 2, marginRight: 4}}/> Syncing...</>
        ) : (
          "Sync Now"
        )}
      </button>
    </div>
  );
}
