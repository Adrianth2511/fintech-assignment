/**
 * Exponential backoff with jitter.
 *
 * Formula: min(base * 2^attempt, maxMs) + jitter(0..jitterMs)
 *
 * Example with base=1000, maxMs=30000:
 *   attempt 0: ~1-2 sec
 *   attempt 1: ~2-4 sec
 *   attempt 2: ~4-8 sec
 *   attempt 3: ~8-16 sec
 */

export interface RetryOptions {
  maxRetries: number;
  baseMs: number;
  maxMs?: number;
  jitterMs?: number;
}

export function calcBackoffMs(attempt: number, opts: RetryOptions): number {
  const { baseMs, maxMs = 30_000, jitterMs = baseMs } = opts;
  const exponential = Math.min(baseMs * Math.pow(2, attempt), maxMs);
  const jitter = Math.random() * jitterMs;
  return Math.floor(exponential + jitter);
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Generic retry wrapper.
 *
 * The operation function receives the attempt number (0-indexed).
 * If the operation throws after all retries, the final error is re-thrown.
 */
export async function withRetry<T>(
  operation: (attempt: number) => Promise<T>,
  opts: RetryOptions,
  onRetry?: (attempt: number, err: unknown, delayMs: number) => void
): Promise<T> {
  let lastError: unknown;

  for (let attempt = 0; attempt <= opts.maxRetries; attempt++) {
    try {
      return await operation(attempt);
    } catch (err) {
      lastError = err;

      if (attempt >= opts.maxRetries) {
        console.error(`[Retry] All ${opts.maxRetries + 1} attempts failed. Giving up.`);
        break;
      }

      const delay = calcBackoffMs(attempt, opts);
      if (onRetry) onRetry(attempt, err, delay);
      console.log(`[Retry] Attempt ${attempt + 1} failed. Retrying in ${delay}ms…`);
      await sleep(delay);
    }
  }

  throw lastError;
}
