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
  'claude.com',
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

// Emoji, flags, skin tones and check marks, with the variation selectors and keycap marks they leave behind, and
// format characters: invisible ones, and bidi controls that could reorder the host shown after the name. ©, ® and ™
// stay, as they can't pass for a check mark.
const BADGE_LOOKALIKES =
  /(?![\u{A9}\u{AE}\u{2122}])[\p{Extended_Pictographic}\p{Regional_Indicator}\p{Emoji_Modifier}\p{Cf}\u{2611}\u{2713}\u{2714}\u{FE0E}\u{FE0F}\u{20E3}]/gu;

/**
 * The client's own name, less the emoji and check marks it could pass for verified with and the invisible and bidi
 * characters, or the host it is known by when it registered without one or nothing else is left.
 */
export function clientDisplayName(name: string | null, identityHost: string | null, redirectHost: string | null) {
  return name?.replace(BADGE_LOOKALIKES, '').replace(/\s+/g, ' ').trim() || identityHost || redirectHost;
}

export function clientName(client: Pick<OauthClientDetails, 'clientId' | 'name' | 'redirectUris' | 'discovered'>) {
  const identityHost = clientIdentityHost(client);
  const redirectHost = client.redirectUris.length > 0 ? urlHost(client.redirectUris[0]!) : null;
  return {
    host: identityHost ?? redirectHost,
    name: clientDisplayName(client.name, identityHost, redirectHost) ?? client.clientId,
  };
}
