FROM node:24.23.0-bookworm-slim

ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable && corepack prepare pnpm@10.34.5 --activate

RUN apt-get update -y && apt-get install -y --no-install-recommends openssl

ENV NODE_ENV="production"

WORKDIR /app

RUN pnpm install -g prisma@6.19.3

# Keep the paths copied here in step with inputs() in .github/workflows/hosted-images.yml
COPY pnpm-workspace.yaml pnpm-lock.yaml package.json ./
COPY dashboard/package.json ./dashboard/
COPY backend/package.json ./backend/
COPY docs/package.json ./docs/
RUN pnpm install --frozen-lockfile --filter .

COPY scripts ./scripts
COPY migrations ./migrations
COPY dashboard/prisma ./prisma

CMD pnpm run migrate-clickhouse && prisma migrate deploy --schema ./prisma/schema.prisma && node scripts/migrate_pgboss.js && node scripts/provision_roles.js
