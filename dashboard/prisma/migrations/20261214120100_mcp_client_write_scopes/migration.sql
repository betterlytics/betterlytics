-- better-auth stores every scope it offered at registration on the OAuth client and refuses any other at authorize,
-- code exchange and refresh. Clients registered while MCP offered only reading could then never be granted a write
-- scope, and only CIMD clients re-register by themselves, so every MCP client gets the full list. Consents and the
-- tokens issued from them keep their scopes: nothing existing gains write access.
UPDATE "OauthClient"
SET "scopes" = '["dashboards:read", "dashboards:create", "funnels:write", "annotations:write", "errors:write", "statuspage:write", "offline_access"]'::jsonb
WHERE "scopes" @> '["dashboards:read"]'::jsonb;
