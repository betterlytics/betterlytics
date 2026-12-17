-- Part 1: McpToken.scopes (was 20261214120000_mcp_token_scopes)
-- Existing tokens get no write scopes, so they stay read-only.
-- AlterTable
ALTER TABLE "McpToken" ADD COLUMN     "scopes" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

-- Part 2: let registered MCP OAuth clients request write scopes (was 20261214120100_mcp_client_write_scopes)
-- better-auth stores every scope it offered at registration on the OAuth client and refuses any other at authorize,
-- code exchange and refresh. Clients registered while MCP offered only reading could then never be granted a write
-- scope, and only CIMD clients re-register by themselves, so every MCP client gets the full list. Consents and the
-- tokens issued from them keep their scopes: nothing existing gains write access.
UPDATE "OauthClient"
SET "scopes" = '["dashboards:read", "dashboards:create", "funnels:write", "annotations:write", "errors:write", "statuspage:write", "offline_access"]'::jsonb
WHERE "scopes" @> '["dashboards:read"]'::jsonb;

-- Part 3: MCP audit log (was 20261214172227_mcp_audit_log)
-- CreateEnum
CREATE TYPE "McpCredentialKind" AS ENUM ('oauth', 'token');

-- CreateEnum
CREATE TYPE "McpToolAccess" AS ENUM ('read', 'write');

-- CreateEnum
CREATE TYPE "McpToolOutcome" AS ENUM ('success', 'error', 'refused');

-- CreateEnum
CREATE TYPE "McpRefusalReason" AS ENUM ('missing_scope', 'role');

-- CreateTable
CREATE TABLE "McpAuditLog" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "credentialKind" "McpCredentialKind" NOT NULL,
    "credentialId" TEXT NOT NULL,
    "credentialName" TEXT,
    "dashboardId" TEXT,
    "domain" TEXT,
    "tool" TEXT NOT NULL,
    "access" "McpToolAccess" NOT NULL,
    "outcome" "McpToolOutcome" NOT NULL,
    "refusalReason" "McpRefusalReason",
    "error" TEXT,
    "durationMs" INTEGER,
    "args" JSONB NOT NULL DEFAULT '{}',
    "result" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "McpAuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "McpAuditLog_createdAt_idx" ON "McpAuditLog"("createdAt");

-- CreateIndex
CREATE INDEX "McpAuditLog_userId_createdAt_idx" ON "McpAuditLog"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "McpAuditLog_access_createdAt_idx" ON "McpAuditLog"("access", "createdAt");

-- CreateIndex
CREATE INDEX "McpAuditLog_outcome_createdAt_idx" ON "McpAuditLog"("outcome", "createdAt");

-- AddForeignKey
ALTER TABLE "McpAuditLog" ADD CONSTRAINT "McpAuditLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Part 4: McpGrant.writeScopes (was 20261216181241_mcp_grant_write_scopes)
-- Existing grants get no write scopes: an OAuth connection writes only with scopes its user ticked
-- on our consent page, whatever its consent row says.
-- AlterTable
ALTER TABLE "McpGrant" ADD COLUMN     "writeScopes" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
