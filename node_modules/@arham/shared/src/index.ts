// ── Shared types used across apps ────────────────────────────────────────────

export type Role = "MANAGEMENT" | "RM" | "EMPLOYEE";
export type TradeSide = "BUY" | "SELL";
export type SyncStatus = "RUNNING" | "SUCCESS" | "FAILED" | "PARTIAL";

// BSE API response shapes
export interface BseClient {
  clientId: string;
  name: string;
  email: string;
  phone: string;
  panMasked: string;
  status: string;
  createdAt: string;
}

export interface BseTrade {
  tradeId: string;
  clientId: string;
  tradeDate: string;
  symbol: string;
  side: TradeSide;
  quantity: number;
  price: number;
  brokerage: number;
  createdAt: string;
}

export interface BseTradesResponse {
  trades: BseTrade[];
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
}

// Internal API response shapes
export interface InternalEmployee {
  employeeId: string;
  name: string;
  email: string;
  role: Role;
  incentiveRate: number;
}

export interface InternalMapping {
  employeeId: string;
  clientId: string;
}

// SSE event
export interface SseEvent {
  type: "DATA_UPDATED" | "SYNC_STARTED" | "SYNC_FAILED" | "HEARTBEAT";
  syncRunId?: string;
  timestamp: string;
  message?: string;
}

// Sync run info (for dashboard)
export interface SyncRunInfo {
  id: string;
  startedAt: string;
  completedAt?: string;
  status: SyncStatus;
  attemptNumber: number;
  errorMessage?: string;
  recordsReceived: number;
  recordsCommitted: number;
}
