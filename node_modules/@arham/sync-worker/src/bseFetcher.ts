/**
 * BSE HTTP fetcher with 30-second timeout.
 *
 * Uses AbortController to enforce timeout — does NOT block the event loop.
 *
 * Returns typed data or throws a typed error (TIMEOUT | FAILURE | NETWORK_ERROR).
 */

import fetch from "node-fetch";
import { BseClient, BseTrade, BseTradesResponse } from "@arham/shared";
import { config } from "./config";

export type BseFetchError = {
  type: "TIMEOUT" | "FAILURE" | "NETWORK_ERROR";
  message: string;
  statusCode?: number;
};

function createTimeout(ms: number): { signal: AbortSignal; clear: () => void } {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  // Node 22 compatible — AbortController is global
  return {
    signal: controller.signal,
    clear: () => clearTimeout(timer),
  };
}

export async function fetchBseClients(): Promise<BseClient[]> {
  const { signal, clear } = createTimeout(config.bseTimeoutMs);

  try {
    const resp = await fetch(`${config.bseUrl}/api/clients`, { signal });
    clear();

    if (!resp.ok) {
      const body = await resp.json().catch(() => ({})) as Record<string, unknown>;
      const err: BseFetchError = {
        type: "FAILURE",
        message: (body.message as string) || `BSE returned ${resp.status}`,
        statusCode: resp.status,
      };
      throw err;
    }

    const data = await resp.json() as { clients: BseClient[] };
    return data.clients;
  } catch (err: unknown) {
    clear();
    if ((err as { name?: string }).name === "AbortError") {
      const fetchErr: BseFetchError = { type: "TIMEOUT", message: `BSE request timed out after ${config.bseTimeoutMs}ms` };
      throw fetchErr;
    }
    if ((err as BseFetchError).type) throw err; // already typed
    const fetchErr: BseFetchError = {
      type: "NETWORK_ERROR",
      message: (err as Error).message,
    };
    throw fetchErr;
  }
}

export async function fetchBseTrades(page = 1, limit = 500): Promise<BseTradesResponse> {
  const { signal, clear } = createTimeout(config.bseTimeoutMs);
  const url = `${config.bseUrl}/api/trades?page=${page}&limit=${limit}`;

  try {
    const resp = await fetch(url, { signal });
    clear();

    if (!resp.ok) {
      const body = await resp.json().catch(() => ({})) as Record<string, unknown>;
      const err: BseFetchError = {
        type: "FAILURE",
        message: (body.message as string) || `BSE returned ${resp.status}`,
        statusCode: resp.status,
      };
      throw err;
    }

    return await resp.json() as BseTradesResponse;
  } catch (err: unknown) {
    clear();
    if ((err as { name?: string }).name === "AbortError") {
      const fetchErr: BseFetchError = { type: "TIMEOUT", message: `BSE request timed out after ${config.bseTimeoutMs}ms` };
      throw fetchErr;
    }
    if ((err as BseFetchError).type) throw err;
    const fetchErr: BseFetchError = {
      type: "NETWORK_ERROR",
      message: (err as Error).message,
    };
    throw fetchErr;
  }
}
