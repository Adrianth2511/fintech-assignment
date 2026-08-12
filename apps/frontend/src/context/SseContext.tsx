/**
 * SSE context — manages a single EventSource connection shared across all pages.
 *
 * When a DATA_UPDATED event arrives, callbacks registered by active pages are
 * invoked so they can refetch their current page's data.
 *
 * Browser auto-reconnects on SSE disconnect — we handle the CONNECTED event
 * to know when the connection is re-established.
 */

import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from "react";
import { SseEvent } from "@arham/shared";
import { API_URL } from "../api/client";

type SseCallback = (event: SseEvent) => void;

interface SseContextType {
  connected: boolean;
  lastEvent: SseEvent | null;
  subscribe: (cb: SseCallback) => () => void;
}

const SseContext = createContext<SseContextType | null>(null);

export function SseProvider({ children, token }: { children: React.ReactNode; token: string | null }) {
  const [connected, setConnected] = useState(false);
  const [lastEvent, setLastEvent] = useState<SseEvent | null>(null);
  const callbacks = useRef<Set<SseCallback>>(new Set());
  const esRef = useRef<EventSource | null>(null);

  useEffect(() => {
    if (!token) return;

    // SSE doesn't support custom headers, so we can't send Bearer token.
    // In production, use a short-lived query param token or cookie.
    // For this demo, SSE events are public (they don't contain sensitive data).
    const url = `${API_URL}/api/events`;
    const es = new EventSource(url);
    esRef.current = es;

    es.onopen = () => setConnected(true);

    es.onmessage = (e) => {
      try {
        const event = JSON.parse(e.data) as SseEvent;
        setLastEvent(event);
        if (event.type !== "HEARTBEAT") {
          callbacks.current.forEach((cb) => cb(event));
        }
      } catch {
        // Malformed event — ignore
      }
    };

    es.onerror = () => {
      setConnected(false);
      // EventSource auto-reconnects — we'll get onopen again
    };

    return () => {
      es.close();
      setConnected(false);
    };
  }, [token]);

  const subscribe = useCallback((cb: SseCallback) => {
    callbacks.current.add(cb);
    return () => callbacks.current.delete(cb);
  }, []);

  return (
    <SseContext.Provider value={{ connected, lastEvent, subscribe }}>
      {children}
    </SseContext.Provider>
  );
}

export function useSse() {
  const ctx = useContext(SseContext);
  if (!ctx) throw new Error("useSse must be used within SseProvider");
  return ctx;
}
