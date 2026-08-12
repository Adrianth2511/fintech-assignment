# Arham Fintech Technical Assessment
**Submission**

## 1. Project Overview
This is a comprehensive full-stack solution to the Arham Fintech dashboard challenge. It demonstrates how to decouple an unreliable, slow external API (Mock BSE) from a fast, responsive user interface using a background synchronization architecture.

## 2. Architecture

The architecture ensures that the dashboard remains independent of BSE availability.

![Architecture Diagram](architecture.md)
(See `docs/architecture.md` for a detailed breakdown).

*   **Mock BSE API (`apps/mock-bse`)**: Simulates the external data source with configurable slow responses (delays) and random failures. 
*   **Sync Worker (`apps/sync-worker`)**: A background service dedicated to pulling data from Mock BSE. It manages retries, transaction boundaries, and timeouts safely. 
*   **Database (`PostgreSQL`)**: The single source of truth for the dashboard. 
*   **Backend (`apps/backend`)**: Provides the internal API to the React frontend. It *never* queries BSE directly. 
*   **Frontend (`apps/frontend`)**: A React SPA that renders dashboards instantly from local data.

## 3. Key Technical Decisions & Features

### Handling 20% Failures & Retries (Staging Pattern)
The `sync-worker` pulls data into memory first. If a `BSE_MID_PULL_FAILURE` happens (which terminates the connection halfway through), the in-memory batch is safely discarded. The worker uses exponential backoff and jitter to retry the pull. Only when a pull is 100% complete and verified does the worker commit the result to PostgreSQL in a single transactional loop.

### No Cron Jobs / Idempotency
The sync is triggered via an HTTP POST to `/api/admin/sync`. We use `upsert` and unique indexes for idempotency, ensuring that overlapping data from retries never creates duplicates. 

### Overlapping Sync Prevention
The worker uses an in-memory lock (Mutex) to prevent two syncs from running on top of each other. 

### Server-Sent Events (SSE)
When the worker commits a successful batch to PostgreSQL, it POSTs a notification to the internal backend. The backend broadcasts a `DATA_UPDATED` SSE to all connected browsers. The React components catch this and instantly refresh their specific endpoints (e.g. page 3 of Trades), keeping memory use low but UI fresh without F5.

### 100x Scaling Strategy
*(See Architecture document for 50k clients / 500k trades approach)*

## 4. Run Instructions 

### Prerequisites
* Docker & Docker Compose
* Node.js v20+

### Database Setup
To seed the DB with deterministic fake data:
```bash
npm install
npm run db:generate
npm run db:migrate:dev 
npm run db:seed
```

### Running Locally (Docker - Recommended)
1. Copy `.env.example` to `.env`
2. `docker-compose up --build -d`
3. Access UI at `http://localhost:5173`

### Simulating Failures & Delays
Configure via environment variables for `mock-bse`:
*   `BSE_DELAY_MS=3000` (Adds a 3-second delay)
*   `BSE_FAILURE_RATE=0.20` (20% chance of random failure mid-pull)

## 5. Demo Credentials (password: `demo1234`)
* **Management**: `manager@demo.com`
* **Relationship Manager (RM)**: `employee1@demo.com`

## 6. How to test the exact requirements

1. **Dashboard operates under 1 sec**: Open the dashboard. It instantly loads because the backend queries indexed postgres columns, skipping BSE entirely.
2. **Dashboard works if BSE is down**: Stop the mock-bse container (`docker stop arham-fintech-assignment-mock-bse-1`). Reload the dashboard. It still works perfectly. 
3. **Live Sync Update**: Keep the UI open. From the Management login, click "Sync Now". Wait for the sync to finish. The UI will automatically flash a green success banner and refresh its data table without F5.
4. **Retry Demo**: Increase the failure rate in the `.env` or docker-compose file. Watch the `sync-worker` terminal logs. When mock-bse drops the connection, the worker safely ignores the incomplete payload, sleeps, and retries. 

