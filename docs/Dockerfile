FROM node:24.23.0-bookworm-slim AS base

ENV NEXT_TELEMETRY_DISABLED=1

ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable && corepack prepare pnpm@10.34.5 --activate

# --------------------------

FROM base as builder

WORKDIR /app

# Keep the paths copied here in step with inputs() in .github/workflows/hosted-images.yml
COPY pnpm-workspace.yaml pnpm-lock.yaml package.json ./
COPY dashboard/package.json ./dashboard/
COPY backend/package.json ./backend/
COPY docs/package.json ./docs/
RUN pnpm install --frozen-lockfile --filter docs

WORKDIR /app/docs

COPY docs/ .

RUN pnpm run build

# --------------------------

FROM base as runner
WORKDIR /app

ENV NODE_ENV=production
ENV HOSTNAME="0.0.0.0"
ENV PORT=3002

RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nextjs

COPY --from=builder /app/docs/public ./docs/public

COPY --from=builder --chown=nextjs:nodejs /app/docs/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/docs/.next/static ./docs/.next/static

WORKDIR /app/docs

USER nextjs

CMD [ "node", "server.js" ]
