import { getChangelogFeed } from '@/content/changelog';
import { ChangelogFeed } from '@/components/changelog/ChangelogFeed';
import {
  ChangelogItemEntry,
  ChangelogMonth,
  ChangelogRoundupEntry,
} from '@/components/changelog/ChangelogEntries';
import { StructuredData } from '@/components/StructuredData';
import { buildSEOConfig, generateSEO, SEO_CONFIGS } from '@/lib/seo';
import { getLocale, getTranslations } from 'next-intl/server';
import type { SupportedLanguages } from '@/constants/i18n';
import { CtaStrip } from '@/components/public/ctaStrip';
import ScrollToTopFab from '@/components/ScrollToTopFab';
import { env } from '@/lib/env';
import { redirect } from 'next/navigation';
import { groupChangelogByMonth, toChangelogFilter } from '@/utils/changelog';

export async function generateMetadata({ params }: { params: Promise<{ locale: SupportedLanguages }> }) {
  const { locale } = await params;
  return generateSEO(await buildSEOConfig(SEO_CONFIGS.changelog), { locale });
}

export default async function ChangelogPage({ searchParams }: { searchParams: Promise<{ type?: string | string[] }> }) {
  if (!env.IS_CLOUD) {
    redirect('/');
  }

  const { type } = await searchParams;
  const t = await getTranslations('public.changelog');
  const seoConfig = await buildSEOConfig(SEO_CONFIGS.changelog);
  const locale = await getLocale();
  const months = groupChangelogByMonth(getChangelogFeed(locale));

  return (
    <>
      <StructuredData config={seoConfig} />

      <section className='from-background via-muted/20 to-background border-border/60 bg-gradient-to-b pt-16 pb-12 text-center md:pt-24 md:pb-16'>
        <div className='container mx-auto max-w-3xl space-y-6 px-4'>
          <p className='text-primary text-xs font-semibold tracking-[0.45em] uppercase'>{t('hero.eyebrow')}</p>
          <div className='space-y-4'>
            <h1 className='text-foreground text-4xl font-semibold tracking-tight md:text-5xl'>
              {t('hero.title')}
            </h1>
            <p className='text-muted-foreground text-lg leading-relaxed md:text-xl'>{t('hero.lead')}</p>
          </div>
        </div>
      </section>

      <section className='container mx-auto max-w-4xl px-4 pb-24'>
        <ChangelogFeed
          initialFilter={toChangelogFilter(type)}
          labels={{
            group: t('filters.label'),
            all: t('filters.all'),
            new: t('filters.new'),
            improved: t('filters.improved'),
            fixed: t('filters.fixed'),
          }}
        >
          <div className='space-y-14'>
            {months.map((month) => (
              <ChangelogMonth key={month.key} monthKey={month.key} locale={locale}>
                {month.entries.map((entry) =>
                  entry.kind === 'item' ? (
                    <ChangelogItemEntry key={entry.id} item={entry} locale={locale} />
                  ) : (
                    <ChangelogRoundupEntry key={entry.id} roundup={entry} locale={locale} />
                  ),
                )}
              </ChangelogMonth>
            ))}
          </div>
        </ChangelogFeed>
      </section>

      <div className='pb-24'>
        <CtaStrip />
      </div>

      <ScrollToTopFab />
    </>
  );
}
