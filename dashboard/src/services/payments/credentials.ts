'server-only';

import { symmetricDecrypt, symmetricEncrypt } from '@/lib/crypto';
import { env } from '@/lib/env';
import { ProviderError } from '@/services/payments/provider';

export type StoredCredentials = { encrypted: string };

export function encryptCredentials(credentials: Record<string, string>): StoredCredentials {
  return { encrypted: symmetricEncrypt(JSON.stringify(credentials), env.INTEGRATION_ENCRYPTION_KEY) };
}

/** A key that can't be read any more, because the encryption key changed, has to be pasted again. */
export function decryptCredentials({ encrypted }: StoredCredentials): Record<string, string> {
  try {
    return JSON.parse(symmetricDecrypt(encrypted, env.INTEGRATION_ENCRYPTION_KEY));
  } catch {
    throw new ProviderError('invalid_credentials', 'decrypt_credentials');
  }
}
