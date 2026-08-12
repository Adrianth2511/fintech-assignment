import React, { useState, useEffect, useCallback } from "react";
import { api } from "../api/client";
import { useSse } from "../context/SseContext";
import { SseEvent } from "@arham/shared";

interface Trade {
  tradeId: string;
  clientId: string;
  tradeDate: string;
  symbol: string;
  side: "BUY" | "SELL";
  quantity: number;
  price: number;
  brokerage: number;
  clientName: string;
}

interface TradesResponse {
  trades: Trade[];
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
}

const PAGE_SIZE = 20;

export default function TradesPage() {
  const { subscribe } = useSse();
  const [trades, setTrades] = useState<Trade[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [clientIdFilter, setClientIdFilter] = useState("");
  const [fromFilter, setFromFilter] = useState("");
  const [toFilter, setToFilter] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refreshFlash, setRefreshFlash] = useState(false);

  const fetchTrades = useCallback(async (p: number, clientId: string, from: string, to: string) => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ page: String(p), limit: String(PAGE_SIZE) });
      if (clientId) params.set("clientId", clientId);
      if (from) params.set("from", from);
      if (to) params.set("to", to);
      const resp = await api.get<TradesResponse>(`/api/trades?${params}`);
      setTrades(resp.trades);
      setTotal(resp.total);
    } catch (err: unknown) {
      const e = err as { message?: string };
      setError(e.message || "Failed to load trades");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTrades(page, clientIdFilter, fromFilter, toFilter);
  }, [page, clientIdFilter, fromFilter, toFilter, fetchTrades]);

  // SSE: auto-refresh
  useEffect(() => {
    const unsub = subscribe((event: SseEvent) => {
      if (event.type === "DATA_UPDATED") {
        fetchTrades(page, clientIdFilter, fromFilter, toFilter);
        setRefreshFlash(true);
        setTimeout(() => setRefreshFlash(false), 3000);
      }
    });
    return unsub;
  }, [subscribe, fetchTrades, page, clientIdFilter, fromFilter, toFilter]);

  const totalPages = Math.ceil(total / PAGE_SIZE);

  return (
    <div className="page">
      {refreshFlash && <div className="data-refreshed-banner">✓ Data updated from BSE sync</div>}

      <div className="page-header">
        <div>
          <h1>Trades</h1>
          <p className="page-subtitle">{total} total trades</p>
        </div>
      </div>

      <div className="filters-bar">
        <div className="form-group">
          <label className="form-label" htmlFor="trade-client-filter">Client ID</label>
          <input
            id="trade-client-filter"
            type="text"
            className="form-input"
            placeholder="e.g. C0001"
            value={clientIdFilter}
            onChange={(e) => { setClientIdFilter(e.target.value); setPage(1); }}
            style={{ width: 140 }}
          />
        </div>
        <div className="form-group">
          <label className="form-label" htmlFor="trade-from">From Date</label>
          <input
            id="trade-from"
            type="date"
            className="form-input"
            value={fromFilter}
            onChange={(e) => { setFromFilter(e.target.value); setPage(1); }}
          />
        </div>
        <div className="form-group">
          <label className="form-label" htmlFor="trade-to">To Date</label>
          <input
            id="trade-to"
            type="date"
            className="form-input"
            value={toFilter}
            onChange={(e) => { setToFilter(e.target.value); setPage(1); }}
          />
        </div>
      </div>

      {error && <div className="alert alert-error">⚠ {error}</div>}

      <div className="card">
        <div className="table-container">
          <table id="trades-table">
            <thead>
              <tr>
                <th>Trade ID</th>
                <th>Client</th>
                <th>Date</th>
                <th>Symbol</th>
                <th>Side</th>
                <th>Quantity</th>
                <th>Price</th>
                <th>Brokerage</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8}>
                    <div className="loading"><div className="spinner" />Loading trades…</div>
                  </td>
                </tr>
              ) : trades.length === 0 ? (
                <tr>
                  <td colSpan={8}>
                    <div className="empty-state">No trades found</div>
                  </td>
                </tr>
              ) : (
                trades.map((t) => (
                  <tr key={t.tradeId}>
                    <td className="font-mono">{t.tradeId}</td>
                    <td>
                      <div style={{ fontWeight: 500 }}>{t.clientName}</div>
                      <div className="font-mono text-muted">{t.clientId}</div>
                    </td>
                    <td>{new Date(t.tradeDate).toLocaleDateString()}</td>
                    <td style={{ fontWeight: 600 }}>{t.symbol}</td>
                    <td>
                      <span className={`badge ${t.side === "BUY" ? "badge-success" : "badge-error"}`}>
                        {t.side}
                      </span>
                    </td>
                    <td>{t.quantity}</td>
                    <td>₹{t.price.toFixed(2)}</td>
                    <td>₹{t.brokerage.toFixed(2)}</td>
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
              id="trades-prev-page"
              className="btn btn-secondary btn-sm"
              disabled={page <= 1 || loading}
              onClick={() => setPage((p) => p - 1)}
            >← Prev</button>
            <span style={{ padding: "5px 10px", fontSize: 12 }}>Page {page} / {totalPages || 1}</span>
            <button
              id="trades-next-page"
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
