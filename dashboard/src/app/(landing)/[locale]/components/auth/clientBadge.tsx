import { useTranslations } from 'next-intl';
import { cn } from '@/landing/lib/cn';
import type { McpConnectClient } from '@/services/auth/mcpConsent.service';
import styles from './consent.module.css';

const ICONS = {
  check: 'M8 1.75a6.25 6.25 0 1 1 0 12.5 6.25 6.25 0 0 1 0-12.5Z M5.5 8.25l1.75 1.75 3.25-3.5',
  triangle: 'M7.13 2.5a1 1 0 0 1 1.74 0l5.4 9.5a1 1 0 0 1-.87 1.5H2.6a1 1 0 0 1-.87-1.5Z M8 6.25v3 M8 11.1v.01',
  alert: 'M8 1.75a6.25 6.25 0 1 1 0 12.5 6.25 6.25 0 0 1 0-12.5Z M8 4.75V8.5 M8 11v.01',
  info: 'M8 1.75a6.25 6.25 0 1 1 0 12.5 6.25 6.25 0 0 1 0-12.5Z M8 7.25V11 M8 5v.01',
  search: 'M7 2.5a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9Z m3.5 8 3 3',
  history: 'M2.5 8a5.5 5.5 0 1 0 1.6-3.9 M2.25 2.5v2.25H4.5 M8 5.25V8l2 1.5',
} as const;

export function ConsentIcon({ name }: { name: keyof typeof ICONS }) {
  return (
    <svg
      viewBox='0 0 16 16'
      fill='none'
      stroke='currentColor'
      strokeWidth='1.5'
      strokeLinecap='round'
      strokeLinejoin='round'
      aria-hidden
    >
      <path d={ICONS[name]} />
    </svg>
  );
}

/**
 * Next to an MCP client's name wherever the connection is asked for: a check for one from a known host, a warning
 * for one that registered itself, and nothing for any other CIMD client, which shows its host instead.
 */
export function ClientBadge({
  client: { verified, identityHost },
  className,
}: {
  client: Pick<McpConnectClient, 'verified' | 'identityHost'>;
  className?: string;
}) {
  const t = useTranslations('public.auth.consent.facts');
  if (!verified && identityHost) return null;
  const label = verified ? t('verified') : t('unverified');
  return (
    <span
      className={cn(styles.badge, verified ? styles.badgeOk : styles.badgeWarn, className)}
      role='img'
      tabIndex={0}
      aria-label={label}
      data-tip={label}
    >
      <ConsentIcon name={verified ? 'check' : 'triangle'} />
    </span>
  );
}

/** A sign-in or sign-up heading that names the app being connected, marked like the consent page. */
export function ConnectTitle({ title, client }: { title: string; client: McpConnectClient }) {
  // an app without a name is already called by its host
  const host = client.identityHost !== client.name ? client.identityHost : null;
  return (
    <>
      {title} <ClientBadge client={client} className='align-middle' />
      {host ? (
        <>
          {' '}
          <span className='align-middle font-mono text-caption tracking-normal break-all text-muted'>{host}</span>
        </>
      ) : null}
    </>
  );
}
