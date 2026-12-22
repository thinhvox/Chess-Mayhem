# API server image (PLAN-M3 M3.6). Build context: the repository root.
FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production
# Manifests first so the dependency layer is cached between code changes.
COPY package.json package-lock.json ./
COPY packages/engine/package.json packages/engine/
COPY packages/i18n/package.json packages/i18n/
COPY packages/shared/package.json packages/shared/
COPY apps/server/package.json apps/server/
COPY apps/web/package.json apps/web/
COPY apps/cli/package.json apps/cli/
RUN npm ci --omit=dev --workspace @chess/server --include-workspace-root=false \
  && npm cache clean --force
COPY tsconfig.json ./
COPY packages packages
COPY apps/server apps/server
USER node
EXPOSE 3000
WORKDIR /app/apps/server
CMD ["npx", "tsx", "src/main.ts"]
