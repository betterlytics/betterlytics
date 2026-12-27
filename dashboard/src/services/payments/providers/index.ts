import type { PaymentProviderId } from '@/entities/payments/payments.entities';
import type { PaymentProvider } from '@/services/payments/provider';
import { polar } from './polar.provider';
import { stripe } from './stripe.provider';

/**
 * Adding a provider takes its id in PAYMENT_PROVIDER_IDS, a module here and its version of the test story
 * (testing/story.ts). Settings, the import, the reports, MCP and telemetry need no change.
 */
export const PAYMENT_PROVIDERS: Record<PaymentProviderId, PaymentProvider> = { stripe, polar };
