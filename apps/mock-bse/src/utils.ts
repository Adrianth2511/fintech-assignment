/**
 * Async delay helper — non-blocking, works with any duration including 10+ minutes.
 */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Parse BSE_DELAY_MS env variable with a sensible fallback.
 */
export function getDelayMs(): number {
  const raw = process.env.BSE_DELAY_MS;
  if (!raw) return 0;
  const n = parseInt(raw, 10);
  return isNaN(n) || n < 0 ? 0 : n;
}

/**
 * Parse BSE_FAILURE_RATE env variable (0–1 float).
 */
export function getFailureRate(): number {
  const raw = process.env.BSE_FAILURE_RATE;
  if (!raw) return 0.2;
  const n = parseFloat(raw);
  if (isNaN(n) || n < 0) return 0;
  if (n > 1) return 1;
  return n;
}

/**
 * Returns true if this request should fail mid-pull.
 * Uses BSE_FORCE_FAIL=true to deterministically fail (for testing).
 */
export function shouldFail(): boolean {
  if (process.env.BSE_FORCE_FAIL === "true") return true;
  if (process.env.BSE_FORCE_FAIL === "false") return false;
  return Math.random() < getFailureRate();
}
