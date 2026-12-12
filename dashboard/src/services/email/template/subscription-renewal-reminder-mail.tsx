import { format } from 'date-fns';
import type { EmailData } from '@/services/email/types';
import { formatPrice } from '@/utils/pricing';
import {
  EmailButton,
  EmailLayout,
  Greeting,
  H1,
  P,
  PrimaryLink,
  renderEmailTemplate,
  withEmailUtm,
} from './_components';

const CAMPAIGN = 'subscription_renewal_reminder';

type SerializableDate = Date | string;

export interface SubscriptionRenewalReminderEmailData extends EmailData {
  userName: string | null;
  planName: string;
  renewalDate: SerializableDate;
  amount: number;
  currency: string;
  billingUrl: string;
}

function formatRenewalDate(value: SerializableDate): string {
  return format(new Date(value), 'MMMM d, yyyy');
}

export function SubscriptionRenewalReminderEmail({
  userName,
  planName,
  renewalDate,
  amount,
  currency,
  billingUrl,
}: SubscriptionRenewalReminderEmailData) {
  const date = formatRenewalDate(renewalDate);

  return (
    <EmailLayout preview={`Your ${planName} plan renews on ${date}.`} campaign={CAMPAIGN}>
      <H1>Your yearly plan renews soon</H1>

      <Greeting userName={userName} />

      <P>
        Your {planName} plan renews on <strong>{date}</strong>, and we&apos;ll charge{' '}
        <strong>{formatPrice(amount, currency)}</strong> for the next year.
      </P>

      <P>
        There&apos;s nothing to do if you want to keep it. To switch to monthly billing, change your plan or
        cancel, open your billing settings before then.
      </P>

      <EmailButton href={withEmailUtm(billingUrl, CAMPAIGN, 'primary_cta')}>Open billing settings</EmailButton>

      <P className='text-sm text-slate-500'>
        Questions? Reply to this email or write to{' '}
        <PrimaryLink href='mailto:support@betterlytics.io'>support@betterlytics.io</PrimaryLink>.
      </P>
    </EmailLayout>
  );
}

SubscriptionRenewalReminderEmail.PreviewProps = {
  to: 'user@example.com',
  userName: 'John Doe',
  planName: 'Plus',
  renewalDate: new Date('2027-06-15T12:00:00.000Z'),
  amount: 9000,
  currency: 'USD',
  billingUrl: 'https://betterlytics.io/billing',
} satisfies SubscriptionRenewalReminderEmailData;

export default SubscriptionRenewalReminderEmail;

export const createSubscriptionRenewalReminderEmailTemplate = (data: SubscriptionRenewalReminderEmailData) =>
  renderEmailTemplate(
    SubscriptionRenewalReminderEmail,
    data,
    `Your Betterlytics plan renews on ${formatRenewalDate(data.renewalDate)}`,
  );
