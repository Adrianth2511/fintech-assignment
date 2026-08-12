# System Architecture

## The Diagram

```text
    [External BSE API] (Unreliable, Slow, Fails Randomly)
           |
           | HTTP GET (30s timeout, Backoff Retry)
           v
    [Sync Worker Service]
           |
           | 1. Pull data to memory (Staging)
           | 2. Ignore partial/failed pulls (Drop memory)
           | 3. On 100% success -> Upsert to Database
           v
    [PostgreSQL Database] 
           | (Primary Source of truth, unique indexes)
           |
           v
    [Backend API Services] <-- (Instant read from DB)
           |
           | JSON + SSE (Server-Sent Events)
           v
    [React Frontend Dashboard]
```

## How It Solves the Requirements

1.  **Why Dashboard is Independent of BSE:** The UI strictly requests data from the Backend. The Backend strictly reads from PostgreSQL. Neither ever talks to BSE. Therefore, `latency(Dashboard) = latency(Backend -> DB)`. 
2.  **How Partial Pulls are Handled:** The `sync-worker` pulls the entire BSE payload into an in-memory staging area (an array of JSON objects). The worker only issues SQL `UPDATE/INSERT` commands *after* all records are received perfectly. If BSE drops the connection, an exception is thrown, the memory gets GC'd, and the production table is completely untouched. 
3.  **How Duplicates are Prevented:** PostgreSQL handles this at the storage engine level with `@@unique` on `tradeId` and `clientId`. Prisma's `createMany({ skipDuplicates: true })` and `upsert` guarantee idempotent writes, meaning running `Sync` 1 time or 100 times results in the exact same database state.
4.  **Overlapping Syncs:** A mutex lock in `sync-worker/src/lock.ts` guards the operation. A second HTTP trigger will be rejected if one is currently in progress. 
5.  **Live Updates (SSE):** When the `sync-worker` successfully completes a DB write cycle, it sends a `DATA_UPDATED` POST internally to the backend. The backend iterates over its mapped SSE clients and pushes an event. The React hooks hear this event, flash the UI, and intelligently refetch just the page the user is currently looking at.

## 100x Data Scaling Strategy

If BSE trade volume increases to **500,000+** records, the architecture requires a few shifts:
1.  **Memory constraints:** We can no longer store 500k trades in Node.js memory. The staging table pattern must move into PostgreSQL. E.g., `Trade_Staging` table.
2.  **Bulk Upserts:** 500k inserts can lock tables. We would use raw Postgres `COPY` commands into the staging table, followed by a raw SQL `INSERT INTO Trades ... ON CONFLICT DO UPDATE` query to move them to production. 
3.  **Distributed Lock:** If we scale to multiple `sync-worker` containers to handle volume, the in-process boolean lock fails. We must swap to PostgreSQL Advisory Locks (`pg_try_advisory_lock`) or Redis distributed locking.
4.  **Cursor Pagination:** If the dashboard needs to query 500k trades, `OFFSET` based pagination becomes too slow in Postgres (`O(N)` scan). We would swap the API to use Cursor based pagination (`where: { tradeId: { gt: lastTradeId } }`).
