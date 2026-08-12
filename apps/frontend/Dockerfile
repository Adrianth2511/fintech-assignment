FROM node:20-bookworm-slim AS builder

WORKDIR /app

COPY package*.json ./
COPY packages/shared packages/shared/
COPY apps/frontend apps/frontend/

RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*
RUN npm install

# Build the frontend (Vite)
RUN npm run build --workspace=apps/frontend

# Server using Nginx
FROM nginx:alpine

# Copy built assets to Nginx static folder
COPY --from=builder /app/apps/frontend/dist /usr/share/nginx/html

# Custom nginx config to handle React Router pushState (fallback to index.html)
RUN echo 'server { \
    listen 80; \
    location / { \
        root /usr/share/nginx/html; \
        index index.html index.htm; \
        try_files $uri $uri/ /index.html; \
    } \
}' > /etc/nginx/conf.d/default.conf

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
