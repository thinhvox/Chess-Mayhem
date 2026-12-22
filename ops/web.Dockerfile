# Web image (PLAN-M3 M3.6): builds the SPA, then Caddy serves it and proxies the API and sockets.
# Build context: the repository root.
FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY packages/engine/package.json packages/engine/
COPY packages/i18n/package.json packages/i18n/
COPY packages/shared/package.json packages/shared/
COPY apps/server/package.json apps/server/
COPY apps/web/package.json apps/web/
COPY apps/cli/package.json apps/cli/
RUN npm ci --workspace @chess/web
COPY tsconfig.json ./
COPY packages packages
COPY apps/web apps/web
RUN npm run build -w @chess/web

FROM caddy:2-alpine
COPY ops/Caddyfile /etc/caddy/Caddyfile
COPY --from=build /app/apps/web/dist /srv
EXPOSE 8080
