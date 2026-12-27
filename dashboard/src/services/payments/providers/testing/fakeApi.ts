import type { PaymentChange } from '@/entities/payments/payments.entities';
import type { PaymentProvider, ProviderApi, ReadWindow } from '@/services/payments/provider';

/** Answers each path with what is given for it, as far as the module's own schema accepts that. */
export function fakeApi(answers: Record<string, unknown>, otherwise?: unknown): ProviderApi {
  return {
    get: async (_operation, path, schema) => schema.parse(answers[path] ?? otherwise),
    find: async (_operation, path, schema) => (path in answers ? schema.parse(answers[path]) : null),
  };
}

export async function readAll(
  provider: PaymentProvider,
  api: ProviderApi,
  window: ReadWindow,
): Promise<PaymentChange[]> {
  const changes: PaymentChange[] = [];
  for await (const change of provider.read(api, window)) changes.push(change);
  return changes;
}
