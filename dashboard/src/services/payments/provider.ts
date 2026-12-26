import type { z } from 'zod';
import type { PaymentChange, PaymentProviderId } from '@/entities/payments/payments.entities';
import type { ProviderErrorCode, ProviderMode } from '@/entities/payments/paymentConnection.entities';

const DAY_MS = 24 * 60 * 60 * 1000;
/** An event takes a few requests to look up, so for more days than this, reading whole lists is faster. */
const MAX_DAYS_BY_EVENT = 2;

/** From (inclusive) and to (exclusive). */
export type ReadWindow = { from: Date; to: Date };

export type RequestParams = Record<string, string | readonly string[]>;

/**
 * The only way a provider module reaches the outside. It adds sign-in, timeouts, retries, error codes and
 * telemetry, and drops every field that the schema doesn't list, names and email addresses included.
 */
export type ProviderApi = {
  /** `operation` is a fixed name for telemetry, so an id in the path never ends up in a label. */
  get: <T>(operation: string, path: string, schema: z.ZodType<T>, params?: RequestParams) => Promise<T>;
  /** The same for a single object that may be gone by now: null when the provider no longer has it. */
  find: <T>(operation: string, path: string, schema: z.ZodType<T>, params?: RequestParams) => Promise<T | null>;
};

export type CredentialField = {
  /** What a valid value looks like. */
  pattern: RegExp;
  placeholder: string;
};

export type ConnectionCheck = { ok: true } | { ok: false; missingPermissions: string[] };

type Credentials<TField extends string> = Record<TField, string>;

type ProviderDefinition<TField extends string> = {
  id: PaymentProviderId;
  name: string;
  /** What the customer pastes. Settings draws its form from this. */
  credentials: Record<TField, CredentialField>;
  /** Where to make the key, and whether that page opens with the permissions already filled in. */
  createKey: { url: string; isPrefilled: boolean };
  /** What the key has to be able to read: the provider's id for each permission, and its label on that page. */
  permissions: Readonly<Record<string, string>>;
  /** What a site adds where its server creates the checkout, with the reference in `visitRef`. */
  checkoutCode: string;
  /** The query parameter that carries the reference on a payment link. */
  linkParameter: string;
  /** Where buyers pay or manage a subscription. Coming back from there is no traffic source. */
  checkoutHosts: readonly string[];
  /** Null when the key itself doesn't say; then live is tried first, and test after that. */
  modeOf: (credentials: Credentials<TField>) => ProviderMode | null;
  /** Where requests go and how they are signed. */
  request: (
    credentials: Credentials<TField>,
    mode: ProviderMode,
  ) => { baseUrl: string; headers: Record<string, string> };
  /** Names the permissions that a refusal (403) asks for, when the provider says. */
  permissionsIn?: (refusal: string) => string[];
  /** Tests the key before it is saved. */
  check: (api: ProviderApi) => Promise<ConnectionCheck>;
  /** Whether the account behind the key has this payment, so that a new key can't bring in another account. */
  hasPayment: (api: ProviderApi, entryId: string) => Promise<boolean>;
  /** Everything that changed between two moments, in the shared format and in any order. */
  read: (api: ProviderApi, window: ReadWindow) => AsyncGenerator<PaymentChange>;
};

/** Everything a provider brings. The rest of the code only ever sees this type. */
export type PaymentProvider = ProviderDefinition<string>;

/** Checks the stored credentials against the module's own fields, so the list of providers needs no type per provider. */
export function definePaymentProvider<const TField extends string>(
  definition: ProviderDefinition<TField>,
): PaymentProvider {
  const fields = Object.keys(definition.credentials) as TField[];
  const checked = (credentials: Record<string, string>) => {
    const missing = fields.filter(
      (field) => !definition.credentials[field].pattern.test(credentials[field] ?? ''),
    );
    if (missing.length > 0) throw new ProviderError('invalid_credentials', `credentials.${missing.join(',')}`);
    return credentials as Credentials<TField>;
  };

  return {
    ...definition,
    modeOf: (credentials) => definition.modeOf(checked(credentials)),
    request: (credentials, mode) => definition.request(checked(credentials), mode),
  };
}

export class ProviderError extends Error {
  /** Never pass on what the provider answered: it can name a customer, and this message goes into traces. */
  constructor(
    readonly code: ProviderErrorCode,
    readonly operation: string,
    readonly permissions: string[] = [],
  ) {
    super(`${operation}: ${code}`);
    this.name = 'ProviderError';
  }

  /** Trying again won't help until the customer changes something. */
  get needsCustomer(): boolean {
    return this.code === 'invalid_credentials' || this.code === 'missing_permission';
  }
}

/**
 * How to read a window from a provider that has both lists and events. The lists have everything that was made in
 * it, many at a time and however long ago. The events also tell what changed on something older, but the provider
 * only keeps them for `eventDays`.
 */
export function planReading(
  { from, to }: ReadWindow,
  eventDays: number,
): { readsLists: boolean; events: ReadWindow | null } {
  const oldestEvent = new Date(Date.now() - eventDays * DAY_MS);
  const isLong = to.getTime() - from.getTime() > MAX_DAYS_BY_EVENT * DAY_MS;
  return {
    readsLists: isLong || from < oldestEvent,
    events: to > oldestEvent ? { from: from > oldestEvent ? from : oldestEvent, to } : null,
  };
}

/** The labels of these permissions, for people. */
export function permissionLabels(provider: PaymentProvider, ids: string[]): string[] {
  return ids.map((id) => provider.permissions[id] ?? id);
}

/** Runs one small request per permission and lists the ones that are refused. */
export async function checkPermissions(
  api: ProviderApi,
  requests: readonly { permission: string; path: string; params?: RequestParams }[],
  anything: z.ZodType,
): Promise<ConnectionCheck> {
  const missing = new Set<string>();
  for (const { permission, path, params } of requests) {
    try {
      await api.get('check', path, anything, params);
    } catch (error) {
      if (!(error instanceof ProviderError) || error.code !== 'missing_permission') throw error;
      const named = error.permissions.length > 0 ? error.permissions : [permission];
      named.forEach((name) => missing.add(name));
    }
  }
  return missing.size > 0 ? { ok: false, missingPermissions: [...missing] } : { ok: true };
}

/** "2900" with two decimals becomes "29.00". Text in, text out, so nothing gets rounded. */
export function fromMinorUnits(minor: number | string, decimals: number): string {
  const text = String(minor);
  const sign = text.startsWith('-') ? '-' : '';
  const digits = text.replace('-', '').padStart(decimals + 1, '0');
  if (decimals === 0) return sign + digits;
  return `${sign}${digits.slice(0, -decimals)}.${digits.slice(-decimals)}`;
}

export function negative(amount: string): string {
  return isZeroAmount(amount) ? amount : `-${amount}`;
}

export function isZeroAmount(amount: string): boolean {
  return /^-?0+(\.0+)?$/.test(amount);
}
