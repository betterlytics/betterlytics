import { MCP_RESOURCE } from '@/mcp/auth/oauth';
import { MCP_READ_SCOPE, MCP_WRITE_SCOPES, OFFLINE_ACCESS_SCOPE } from '@/mcp/auth/scopes';

// The scope the client asked for, kept in the signed request so the consent page can tick its write permissions
export const REQUESTED_SCOPE_PARAM = 'requested_scope';

function words(value: unknown): string[] | null {
  return typeof value === 'string' ? value.split(' ').filter(Boolean) : null;
}

function withWords(base: readonly string[], more: readonly string[]): string[] {
  return [...base, ...more.filter((word) => !base.includes(word))];
}

/** What every authorization request gets before the OAuth provider sees it. */
export function withMcpAuthorizationDefaults(params: Record<string, unknown>): Record<string, unknown> {
  const prompt = words(params.prompt) ?? [];
  const silent = prompt.includes('none');
  const asked = words(params.scope);
  // Without a scope the library grants every scope the client registered, which includes every write scope. A
  // connection lasts while it is used, which takes a refresh token, and those need offline_access: clients that only
  // ask for the scopes in our resource metadata leave it out.
  const scope = withWords(asked?.length ? asked : [MCP_READ_SCOPE], [OFFLINE_ACCESS_SCOPE]);
  return {
    ...params,
    // Consent shows on every connect, so reconnecting can change the dashboards. A prompt=none request asks for no
    // page at all and is left to the library, which only answers it silently while the consent covers its scope.
    ...(silent || prompt.includes('consent') ? {} : { prompt: [...prompt, 'consent'].join(' ') }),
    // The consent page offers every write permission, so the request asks for them all and the page submits only the
    // ticked ones. Going back through sign-in sends the widened request here again, where the first stash stays.
    scope: silent ? scope.join(' ') : withWords(scope, [MCP_READ_SCOPE, ...MCP_WRITE_SCOPES]).join(' '),
    ...(typeof params[REQUESTED_SCOPE_PARAM] === 'string' ? {} : { [REQUESTED_SCOPE_PARAM]: scope.join(' ') }),
    // Without a resource the library issues an opaque token, and the MCP endpoint only takes JWTs bound to it
    ...(params.resource === undefined ? { resource: MCP_RESOURCE } : {}),
  };
}
