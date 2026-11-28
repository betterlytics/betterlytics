import type { OauthClientDetails } from '@/entities/dashboard/mcpOAuth.entities';

export function urlHost(value: string): string | null {
  try {
    return new URL(value).host;
  } catch {
    return null;
  }
}

/** The host that vouches for a CIMD client: its client_id URL's. DCR clients name themselves, so they have none. */
export function clientIdentityHost(client: Pick<OauthClientDetails, 'clientId' | 'discovered'>): string | null {
  return client.discovered ? urlHost(client.clientId) : null;
}

// Hosts serving the metadata documents of Claude and Claude Code, ChatGPT, VS Code, Cursor and Antigravity
const VERIFIED_CLIENT_HOSTS = new Set([
  'claude.ai',
  'chatgpt.com',
  'vscode.dev',
  'cursor.com',
  'antigravity.google',
]);

/**
 * How far we vouch for a client: a CIMD client from a host we know is verified; one from any other host is only
 * identified by that host, since any host can serve a document that names itself Claude; a DCR client registered
 * itself and is neither.
 */
export type ClientTrust = 'verified' | 'identified' | 'selfRegistered';

export function clientTrust(client: Pick<OauthClientDetails, 'clientId' | 'discovered'>): ClientTrust {
  const host = clientIdentityHost(client);
  if (!host) return 'selfRegistered';
  return VERIFIED_CLIENT_HOSTS.has(host) ? 'verified' : 'identified';
}

/** The client's own name, or the host it is known by when it registered without one. */
export function clientDisplayName(name: string | null, identityHost: string | null, redirectHost: string | null) {
  return name?.trim() || identityHost || redirectHost;
}
