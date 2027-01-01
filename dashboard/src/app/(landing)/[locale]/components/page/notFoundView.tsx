import { ArrowLeft } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { isClientFeatureEnabled } from '@/lib/client-feature-flags';
import { Nav } from '@/landing/components/nav/nav';
import { PageFrame } from '@/landing/components/page/pageShell';
import { BrandLink } from '@/landing/components/ui/brandMark';
import { buttonStyles } from '@/landing/components/ui/button';
import { Heading, Lede } from '@/landing/components/ui/text';
import { VoltCard } from '@/landing/components/ui/voltCard';
import { IDS } from '@/landing/lib/ids';
import { EchoNumerals } from './echoNumerals';

export function NotFoundView() {
  const t = useTranslations('public.notFound');
  return (
    <PageFrame>
      <title>{`404 · ${t('title')} | Betterlytics`}</title>
      {isClientFeatureEnabled('isCloud') ? (
        <Nav />
      ) : (
        <header className='flex h-18 items-center px-[calc(var(--pad)+(var(--wall)-24px)/2)] max-sm:h-14 max-sm:px-(--pad)'>
          <BrandLink />
        </header>
      )}
      <main
        id={IDS.main}
        className='relative flex flex-1 flex-col px-[calc(var(--pad)+12px)] pt-3 pb-6 before:bleed-rule before:top-0 before:bg-rule max-sm:px-1 max-sm:pt-1 max-sm:pb-2'
      >
        <VoltCard variant='notFound'>
          <EchoNumerals />
          <Heading
            as='h1'
            size='display-1'
            className='text-balance text-on-volt max-sm:text-[clamp(2rem,9vw,2.5rem)] max-sm:leading-none'
          >
            <span className='sr-only'>404 </span>
            {t('title')}
          </Heading>
          <Lede className='mt-4 max-w-[52ch] text-on-volt max-sm:text-title max-sm:leading-6'>
            {t('description')}
          </Lede>
          <Link
            href='/'
            className={buttonStyles({
              variant: 'paper',
              size: 'lg',
              className: 'group mt-8 max-sm:mt-7 max-sm:w-full max-sm:max-w-80 max-sm:py-3.5',
            })}
          >
            <ArrowLeft aria-hidden className='size-4.5 transition-transform group-hover:-translate-x-0.5' />
            {t('goHome')}
          </Link>
        </VoltCard>
      </main>
    </PageFrame>
  );
}
