/**
 * In-process lock (mutex) for sync operations.
 *
 * Guarantees only one active BSE sync at a time within a single process.
 *
 * Scaling note:
 *  For multi-instance deployment (multiple sync-worker pods), replace this
 *  with a distributed lock using PostgreSQL advisory locks:
 *
 *    SELECT pg_try_advisory_lock(12345);  -- acquire
 *    SELECT pg_advisory_unlock(12345);    -- release
 *
 *  Or use a Redis SETNX / Redlock implementation.
 *
 *  The core sync logic (bseFetcher, syncRunner) is completely decoupled
 *  from the lock mechanism — swap the lock without changing sync logic.
 */

let _locked = false;
let _lockHolder: string | null = null;

export function acquireLock(syncRunId: string): boolean {
  if (_locked) {
    console.warn(`[Lock] Already held by syncRun ${_lockHolder} — rejecting ${syncRunId}`);
    return false;
  }
  _locked = true;
  _lockHolder = syncRunId;
  console.log(`[Lock] Acquired by syncRun ${syncRunId}`);
  return true;
}

export function releaseLock(syncRunId: string): void {
  if (_lockHolder !== syncRunId) {
    console.warn(`[Lock] Release attempt from non-holder: ${syncRunId} (held by ${_lockHolder})`);
    return;
  }
  _locked = false;
  _lockHolder = null;
  console.log(`[Lock] Released by syncRun ${syncRunId}`);
}

export function isLocked(): boolean {
  return _locked;
}

export function getLockHolder(): string | null {
  return _lockHolder;
}
