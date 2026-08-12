FROM node:20-bookworm-slim AS builder

WORKDIR /app

# Copy root configs
COPY package*.json ./

# Copy packages
COPY packages/shared packages/shared/
COPY prisma prisma/
COPY apps/backend apps/backend/

RUN npm install
RUN ./node_modules/.bin/prisma generate --schema=prisma/schema.prisma
RUN npm run build --workspace=apps/backend

FROM node:20-bookworm-slim
WORKDIR /app

COPY --from=builder /app/package*.json ./
COPY --from=builder /app/packages/shared packages/shared/
COPY --from=builder /app/prisma prisma/
COPY --from=builder /app/node_modules/.prisma node_modules/.prisma/
COPY --from=builder /app/apps/backend/package*.json apps/backend/
COPY --from=builder /app/apps/backend/dist apps/backend/dist/

RUN apt-get update && apt-get install -y --no-install-recommends curl openssl && rm -rf /var/lib/apt/lists/*
RUN npm install --include=dev

ENV NODE_ENV=production
ENV PORT=4000
ENV PATH=/app/node_modules/.bin:$PATH

EXPOSE 4000

# Run migrations then start
CMD sh -c "./node_modules/.bin/prisma migrate deploy --schema=prisma/schema.prisma && node apps/backend/dist/index.js"
