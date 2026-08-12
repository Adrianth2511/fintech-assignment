FROM node:20-bookworm-slim AS builder

WORKDIR /app

# Copy root configurations
COPY package*.json ./

# Copy shared package
COPY packages/shared packages/shared/

# Copy target app
COPY apps/mock-bse apps/mock-bse/

# Install dependencies for workspaces
RUN apt-get update && apt-get install -y --no-install-recommends openssl curl && rm -rf /var/lib/apt/lists/*
RUN npm install

# Build
RUN npm run build --workspace=apps/mock-bse

FROM node:20-bookworm-slim
WORKDIR /app

COPY --from=builder /app/package*.json ./
COPY --from=builder /app/packages/shared packages/shared/
COPY --from=builder /app/apps/mock-bse/package*.json apps/mock-bse/
COPY --from=builder /app/apps/mock-bse/dist apps/mock-bse/dist/

RUN apt-get update && apt-get install -y --no-install-recommends curl openssl && rm -rf /var/lib/apt/lists/*
RUN npm install --omit=dev

ENV NODE_ENV=production
ENV BSE_PORT=4001
ENV BSE_DELAY_MS=3000
ENV BSE_FAILURE_RATE=0

EXPOSE 4001

CMD ["node", "apps/mock-bse/dist/index.js"]
