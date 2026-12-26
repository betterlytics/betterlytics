import type { EmailData } from '@/services/email/types';
import {
  EmailButton,
  EmailLayout,
  Greeting,
  H1,
  P,
  renderEmailTemplate,
  SupportLine,
  withEmailUtm,
} from './_components';

const CAMPAIGN = 'payment_connection_problem';

export interface PaymentConnectionProblemEmailData extends EmailData {
  userName: string | null;
  dashboardDomain: string;
  providerName: string;
  /** Empty when the key itself is refused. */
  missingPermissions: string[];
  settingsUrl: string;
}

export function PaymentConnectionProblemEmail({
  userName,
  dashboardDomain,
  providerName,
  missingPermissions,
  settingsUrl,
}: PaymentConnectionProblemEmailData) {
  return (
    <EmailLayout preview={`Revenue on ${dashboardDomain} has stopped updating.`} campaign={CAMPAIGN}>
      <H1>{providerName} needs your attention</H1>

      <Greeting userName={userName} />

      <P>
        Revenue on <strong>{dashboardDomain}</strong> has stopped updating.{' '}
        {missingPermissions.length > 0 ? (
          <>
            Your {providerName} key is missing a permission: <strong>{missingPermissions.join(', ')}</strong>.
          </>
        ) : (
          <>{providerName} no longer accepts the key, which happens when it is deleted, replaced or expired.</>
        )}
      </P>

      <P>Paste a new key to continue. Payments made in the meantime are added right after that.</P>

      <EmailButton href={withEmailUtm(settingsUrl, CAMPAIGN, 'primary_cta')}>Open revenue settings</EmailButton>

      <SupportLine />
    </EmailLayout>
  );
}

PaymentConnectionProblemEmail.PreviewProps = {
  to: 'user@example.com',
  userName: 'Alice',
  dashboardDomain: 'example.com',
  providerName: 'Stripe',
  missingPermissions: [],
  settingsUrl: 'https://betterlytics.io/dashboard/abc/settings/revenue',
} satisfies PaymentConnectionProblemEmailData;

export default PaymentConnectionProblemEmail;

export const createPaymentConnectionProblemEmailTemplate = (data: PaymentConnectionProblemEmailData) =>
  renderEmailTemplate(
    PaymentConnectionProblemEmail,
    data,
    `${data.providerName} needs your attention on ${data.dashboardDomain}`,
  );
