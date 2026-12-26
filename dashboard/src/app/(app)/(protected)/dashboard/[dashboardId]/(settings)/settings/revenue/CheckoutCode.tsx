'use client';

import { useState } from 'react';
import dynamic from 'next/dynamic';
import { Check, Copy } from 'lucide-react';
import { useTranslations } from 'next-intl';
import ExternalLink from '@/components/ExternalLink';
import { Button } from '@/components/ui/button';
import {
  UnderlineTabs,
  UnderlineTabsContent,
  UnderlineTabsList,
  UnderlineTabsTrigger,
} from '@/components/ui/UnderlineTabs';
import { REVENUE_DOCS_URL } from '@/constants/revenue';
import type { ProviderSetup } from '@/entities/payments/paymentSettings.entities';
import type { PaymentProviderId } from '@/entities/payments/payments.entities';
import { useCopy } from '@/hooks/use-copy';
import { BROWSER_CODE, checkoutPrompt } from './checkoutPrompt';

// Prism highlights code before React gets to it, so on the server's HTML the two would disagree
const CodeBlock = dynamic(() => import('@/components/integration/CodeBlock').then((m) => m.CodeBlock), {
  ssr: false,
});

type CheckoutCodeProps = {
  providers: ProviderSetup[];
  initialProvider?: PaymentProviderId;
};

/** What a site adds to its checkout, to read or to hand to a coding agent. */
export function CheckoutCode({ providers, initialProvider }: CheckoutCodeProps) {
  const t = useTranslations('revenue.settings.code');
  const [providerId, setProviderId] = useState<string>(initialProvider ?? providers[0].id);
  const { copied, copy } = useCopy({ failedMessage: t('copyFailed') });
  const provider = providers.find(({ id }) => id === providerId) ?? providers[0];

  return (
    <div className='space-y-4'>
      <UnderlineTabs value={provider.id} onValueChange={setProviderId} className='w-full'>
        <UnderlineTabsList>
          {providers.map(({ id, name }) => (
            <UnderlineTabsTrigger key={id} value={id}>
              {name}
            </UnderlineTabsTrigger>
          ))}
        </UnderlineTabsList>
        {providers.map(({ id, checkoutCode }) => (
          <UnderlineTabsContent key={id} value={id} className='space-y-3 pt-2'>
            <div className='space-y-1'>
              <p className='text-sm'>{t('browser')}</p>
              <CodeBlock code={BROWSER_CODE} language='javascript' />
            </div>
            <div className='space-y-1'>
              <p className='text-sm'>{t('server')}</p>
              <CodeBlock code={checkoutCode} language='javascript' />
            </div>
          </UnderlineTabsContent>
        ))}
      </UnderlineTabs>

      <div className='flex flex-wrap items-center justify-between gap-3'>
        <ExternalLink
          href={REVENUE_DOCS_URL}
          target='_blank'
          rel='noopener noreferrer'
          className='text-primary text-sm underline underline-offset-2'
        >
          {t('docs')}
        </ExternalLink>
        <Button
          variant='outline'
          size='sm'
          className='cursor-pointer'
          onClick={() => copy(checkoutPrompt(provider))}
        >
          {copied ? <Check className='size-3.5' /> : <Copy className='size-3.5' />}
          {copied ? t('promptCopied') : t('copyPrompt')}
        </Button>
      </div>
    </div>
  );
}
