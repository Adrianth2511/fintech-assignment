"use strict";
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
Object.defineProperty(exports, "__esModule", { value: true });
exports.acquireLock = acquireLock;
exports.releaseLock = releaseLock;
exports.isLocked = isLocked;
exports.getLockHolder = getLockHolder;
let _locked = false;
let _lockHolder = null;
function acquireLock(syncRunId) {
    if (_locked) {
        console.warn(`[Lock] Already held by syncRun ${_lockHolder} — rejecting ${syncRunId}`);
        return false;
    }
    _locked = true;
    _lockHolder = syncRunId;
    console.log(`[Lock] Acquired by syncRun ${syncRunId}`);
    return true;
}
function releaseLock(syncRunId) {
    if (_lockHolder !== syncRunId) {
        console.warn(`[Lock] Release attempt from non-holder: ${syncRunId} (held by ${_lockHolder})`);
        return;
    }
    _locked = false;
    _lockHolder = null;
    console.log(`[Lock] Released by syncRun ${syncRunId}`);
}
function isLocked() {
    return _locked;
}
function getLockHolder() {
    return _lockHolder;
}
