-- Existing tokens get no write scopes, so they stay read-only.
-- AlterTable
ALTER TABLE "McpToken" ADD COLUMN     "scopes" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
