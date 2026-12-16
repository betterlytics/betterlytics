FROM node:24.23.0-bookworm-slim AS base

# Disable Next Telemetry
ENV NEXT_TELEMETRY_DISABLED=1

# Setup pnpm
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable && corepack prepare pnpm@10.34.5 --activate

RUN apt-get update -y && apt-get install -y openssl wget

# --------------------------

FROM base AS builder

WORKDIR /app

ENV NODE_OPTIONS="--max-old-space-size=4096"

# Keep the paths copied here in step with inputs() in .github/workflows/hosted-images.yml
COPY pnpm-workspace.yaml pnpm-lock.yaml package.json ./
COPY dashboard/package.json ./dashboard/
COPY backend/package.json ./backend/
COPY docs/package.json ./docs/
RUN pnpm install --frozen-lockfile --filter dashboard

COPY dashboard/.env.build ./.env
COPY dashboard/prisma ./dashboard/prisma

WORKDIR /app/dashboard

RUN pnpm exec prisma generate

COPY dashboard/ .

RUN test -f src/content/changelog/merge-dates.json || { echo "Run node dashboard/scripts/changelog-dates.mjs before building this image" >&2; exit 1; }
RUN pnpm run build

# --------------------------

FROM base AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV HOSTNAME="0.0.0.0"

RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nextjs

COPY --from=builder /app/dashboard/public ./dashboard/public

COPY --from=builder --chown=nextjs:nodejs /app/dashboard/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/dashboard/.next/static ./dashboard/.next/static

WORKDIR /app/dashboard

USER nextjs

CMD [ "node", "server.js" ]