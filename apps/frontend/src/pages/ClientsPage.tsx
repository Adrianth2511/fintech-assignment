import React, { useState, useEffect, useCallback } from "react";
import { api } from "../api/client";
import { useSse } from "../context/SseContext";
import { SseEvent } from "@arham/shared";

interface Client {
  clientId: string;
  name: string;
  email: string;
  phone: string;
  status: string;
  rmName: string | null;
  rmId: string | null;
}

interface ClientsResponse {
  clients: Client[];
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
}

const PAGE_SIZE = 20;

export default function ClientsPage() {
  const { subscribe } = useSse();
  const [clients, setClients] = useState<Client[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refreshFlash, setRefreshFlash] = useState(false);

  const fetchClients = useCallback(async (p: number, s: string) => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ page: String(p), limit: String(PAGE_SIZE) });
      if (s) params.set("search", s);
      const resp = await api.get<ClientsResponse>(`/api/clients?${params}`);
      setClients(resp.clients);
      setTotal(resp.total);
    } catch (err: unknown) {
      const e = err as { message?: string };
      setError(e.message || "Failed to load clients");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchClients(page, search);
  }, [page, search, fetchClients]);

  // SSE: auto-refresh when BSE data is updated
  useEffect(() => {
    const unsub = subscribe((event: SseEvent) => {
      if (event.type === "DATA_UPDATED") {
        fetchClients(page, search);
        setRefreshFlash(true);
        setTimeout(() => setRefreshFlash(false), 3000);
      }
    });
    return unsub;
  }, [subscribe, fetchClients, page, search]);

  const totalPages = Math.ceil(total / PAGE_SIZE);

  return (
    <div className="page">
      {refreshFlash && <div className="data-refreshed-banner">✓ Data updated from BSE sync</div>}

      <div className="page-header">
        <div>
          <h1>Clients</h1>
          <p className="page-subtitle">{total} total clients</p>
        </div>
      </div>

      <div className="filters-bar">
        <div className="form-group">
          <label className="form-label" htmlFor="client-search">Search</label>
          <input
            id="client-search"
            type="text"
            className="form-input"
            placeholder="Name, ID, or email…"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            style={{ width: 240 }}
          />
        </div>
      </div>

      {error && <div className="alert alert-error">⚠ {error}</div>}

      <div className="card">
        <div className="table-container">
          <table id="clients-table">
            <thead>
              <tr>
                <th>Client ID</th>
                <th>Name</th>
                <th>Email</th>
                <th>Phone</th>
                <th>Status</th>
                <th>Relationship Manager</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6}>
                    <div className="loading"><div className="spinner" />Loading clients…</div>
                  </td>
                </tr>
              ) : clients.length === 0 ? (
                <tr>
                  <td colSpan={6}>
                    <div className="empty-state">No clients found</div>
                  </td>
                </tr>
              ) : (
                clients.map((c) => (
                  <tr key={c.clientId}>
                    <td className="font-mono">{c.clientId}</td>
                    <td>{c.name}</td>
                    <td>{c.email}</td>
                    <td>{c.phone}</td>
                    <td>
                      <span className={`badge ${c.status === "ACTIVE" ? "badge-success" : "badge-neutral"}`}>
                        {c.status}
                      </span>
                    </td>
                    <td>{c.rmName ? <span className="badge badge-blue">{c.rmName}</span> : <span className="text-muted">—</span>}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="pagination">
          <span>
            {total > 0 ? `Showing ${(page - 1) * PAGE_SIZE + 1}–${Math.min(page * PAGE_SIZE, total)} of ${total}` : "No results"}
          </span>
          <div className="pagination-controls">
            <button
              id="clients-prev-page"
              className="btn btn-secondary btn-sm"
              disabled={page <= 1 || loading}
              onClick={() => setPage((p) => p - 1)}
            >← Prev</button>
            <span style={{ padding: "5px 10px", fontSize: 12 }}>Page {page} / {totalPages || 1}</span>
            <button
              id="clients-next-page"
              className="btn btn-secondary btn-sm"
              disabled={page >= totalPages || loading}
              onClick={() => setPage((p) => p + 1)}
            >Next →</button>
          </div>
        </div>
      </div>
    </div>
  );
}
