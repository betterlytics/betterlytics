import { format } from 'date-fns';
import type { EmailData } from '@/services/email/types';
import {
  EmailButton,
  EmailLayout,
  Greeting,
  H1,
  P,
  renderEmailTemplate,
  subjectText,
  SupportLine,
  withEmailUtm,
} from './_components';

const CAMPAIGN = 'api_key_expiring';

type SerializableDate = Date | string;

export interface ApiKeyExpiringEmailData extends EmailData {
  userName: string | null;
  keyName: string;
  keyLastFour: string;
  dashboardDomain: string;
  expiresAt: SerializableDate;
  settingsUrl: string;
}

function formatExpiryDate(value: SerializableDate): string {
  return format(new Date(value), 'MMMM d, yyyy');
}

export function ApiKeyExpiringEmail({
  userName,
  keyName,
  keyLastFour,
  dashboardDomain,
  expiresAt,
  settingsUrl,
}: ApiKeyExpiringEmailData) {
  const date = formatExpiryDate(expiresAt);

  return (
    <EmailLayout preview={`Replace it before ${date} to keep your integration running.`} campaign={CAMPAIGN}>
      <H1>An API key expires soon</H1>

      <Greeting userName={userName} />

      <P>
        The API key <strong>{keyName}</strong> (bla_…{keyLastFour}) for <strong>{dashboardDomain}</strong> expires
        on <strong>{date}</strong>. After that, every request made with it will fail.
      </P>

      <P>
        A key can&apos;t be extended. To keep your integration running, create a new key, use it in place of the
        old one, then revoke the old key.
      </P>

      <EmailButton href={withEmailUtm(settingsUrl, CAMPAIGN, 'primary_cta')}>Open API settings</EmailButton>

      <P className='text-sm text-slate-500'>
        If you&apos;ve already replaced this key or no longer need it, there&apos;s nothing to do.
      </P>

      <SupportLine />
    </EmailLayout>
  );
}

ApiKeyExpiringEmail.PreviewProps = {
  to: 'user@example.com',
  userName: 'John Doe',
  keyName: 'Weekly report script',
  keyLastFour: 'a1b2',
  dashboardDomain: 'example.com',
  expiresAt: new Date('2027-06-15T12:00:00.000Z'),
  settingsUrl: 'https://betterlytics.io/dashboard/dash-1/settings/api',
} satisfies ApiKeyExpiringEmailData;

export default ApiKeyExpiringEmail;

export const createApiKeyExpiringEmailTemplate = (data: ApiKeyExpiringEmailData) =>
  renderEmailTemplate(
    ApiKeyExpiringEmail,
    data,
    `API key "${subjectText(data.keyName)}" expires on ${formatExpiryDate(data.expiresAt)}`,
  );
