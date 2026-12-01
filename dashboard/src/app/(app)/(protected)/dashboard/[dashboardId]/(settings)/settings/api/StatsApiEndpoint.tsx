'use client';

import { useTranslations } from 'next-intl';
import { Label } from '@/components/ui/label';
import { CopyButton } from '@/components/CopyButton';
import ExternalLink from '@/components/ExternalLink';
import { STATS_API_DOCS_URL } from '@/constants/statsApi';

export function StatsApiEndpoint({ endpointUrl }: { endpointUrl: string }) {
  const t = useTranslations('dashboard.settings.apiKeys.endpoint');

  const docsLink = (chunks: React.ReactNode) => (
    <ExternalLink
      href={STATS_API_DOCS_URL}
      target='_blank'
      rel='noopener noreferrer'
      className='text-primary underline underline-offset-2'
    >
      {chunks}
    </ExternalLink>
  );

  return (
    <div className='space-y-1.5'>
      <Label className='text-muted-foreground'>{t('label')}</Label>
      <div className='flex items-center gap-2'>
        <p className='border-border bg-background min-w-0 flex-1 rounded-md border px-3 py-2 font-mono text-xs break-all select-all'>
          {endpointUrl}
        </p>
        <CopyButton
          text={endpointUrl}
          ariaLabel={t('copy')}
          copiedLabel={t('copied')}
          className='text-muted-foreground hover:text-foreground hover:bg-muted flex size-8 flex-none cursor-pointer items-center justify-center rounded-md transition-colors'
          iconClassName='size-4'
        />
      </div>
      <p className='text-muted-foreground text-xs'>{t.rich('hint', { link: docsLink })}</p>
    </div>
  );
}
