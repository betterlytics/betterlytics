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
