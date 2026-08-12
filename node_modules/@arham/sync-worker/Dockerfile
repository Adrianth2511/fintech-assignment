FROM node:20-bookworm-slim AS builder

WORKDIR /app

# Copy root configs
COPY package*.json ./

# Copy packages
COPY packages/shared packages/shared/
COPY prisma prisma/
COPY apps/sync-worker apps/sync-worker/

RUN npm install
RUN ./node_modules/.bin/prisma generate --schema=prisma/schema.prisma
RUN npm run build --workspace=apps/sync-worker

FROM node:20-bookworm-slim
WORKDIR /app

COPY --from=builder /app/package*.json ./
COPY --from=builder /app/packages/shared packages/shared/
COPY --from=builder /app/prisma prisma/
COPY --from=builder /app/node_modules/.prisma node_modules/.prisma/
COPY --from=builder /app/apps/sync-worker/package*.json apps/sync-worker/
COPY --from=builder /app/apps/sync-worker/dist apps/sync-worker/dist/

RUN apt-get update && apt-get install -y --no-install-recommends curl openssl && rm -rf /var/lib/apt/lists/*
RUN npm install --include=dev

ENV NODE_ENV=production
ENV WORKER_PORT=4002

EXPOSE 4002

CMD ["node", "apps/sync-worker/dist/index.js"]
