# Run database API. Build from the repository root (it needs the workspace packages):
#   docker build -f apps/api/Dockerfile -t groundup-api .
# Normally started through compose.yaml, together with Postgres.
FROM node:22-slim

RUN corepack enable && corepack prepare pnpm@8.15.4 --activate
WORKDIR /app

# Dependencies first, so editing source does not reinstall them. pnpm needs every workspace
# package.json to read the lockfile, but only the API and what it depends on is installed.
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json tsconfig.base.json ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
COPY packages/engine/package.json packages/engine/package.json
COPY packages/content/package.json packages/content/package.json
COPY packages/metrics/package.json packages/metrics/package.json
COPY packages/balance/package.json packages/balance/package.json
RUN pnpm install --frozen-lockfile --filter "@groundup/api..."

COPY packages/engine packages/engine
COPY packages/content packages/content
COPY packages/metrics packages/metrics
COPY apps/api apps/api

ENV NODE_ENV=production \
    PORT=8787
USER node
WORKDIR /app/apps/api
EXPOSE 8787

HEALTHCHECK --interval=10s --timeout=3s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||8787)+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

# Applies pending migrations, then serves. tsx is called directly so nothing is downloaded at start.
CMD ["./node_modules/.bin/tsx", "src/server.ts"]
