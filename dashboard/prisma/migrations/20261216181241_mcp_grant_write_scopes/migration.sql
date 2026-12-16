-- Existing grants get no write scopes: an OAuth connection writes only with scopes its user ticked
-- on our consent page, whatever its consent row says.
ALTER TABLE "McpGrant" ADD COLUMN     "writeScopes" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
