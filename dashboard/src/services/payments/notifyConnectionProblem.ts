'server-only';

import type { PaymentConnectionWithSite } from '@/entities/payments/paymentConnection.entities';
import { sharedEmailEnv } from '@/lib/env/shared.env';
import { findDashboardMembers } from '@/repositories/postgres/dashboard.repository';
import { enqueueEmail } from '@/services/email/email.service';
import { createUserRecipientKey } from '@/services/email/recipient-key.service';
import { permissionLabels, type ProviderError } from '@/services/payments/provider';
import { PAYMENT_PROVIDERS } from '@/services/payments/providers';

/**
 * Tells the owner that a key stopped working, since a day without updates looks just like a day without sales.
 * Call it once per problem: when the connection goes from working to not working.
 */
export async function notifyConnectionProblem(
  connection: PaymentConnectionWithSite,
  problem: ProviderError,
): Promise<void> {
  const provider = PAYMENT_PROVIDERS[connection.provider];
  try {
    const members = await findDashboardMembers(connection.dashboardId);

    for (const { role, user } of members) {
      if (role !== 'owner' || !user.email) continue;
      await enqueueEmail({
        type: 'payment-connection-problem',
        recipientKey: createUserRecipientKey(user.id),
        campaignKey: `payment-connection-problem:${connection.id}:${new Date().toISOString()}`,
        data: {
          to: user.email,
          userName: user.name,
          dashboardDomain: connection.domain,
          providerName: provider.name,
          missingPermissions: permissionLabels(provider, problem.permissions),
          settingsUrl: `${sharedEmailEnv.publicBaseUrl}/dashboard/${connection.dashboardId}/settings/revenue`,
        },
      });
    }
  } catch (err) {
    // The problem is saved on the connection, so Settings shows it either way
    console.error('Failed to enqueue payment-connection-problem email:', { connectionId: connection.id, err });
  }
}
