import type { ComponentType } from 'react';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { NextIntlClientProvider } from 'next-intl';
import { getMessages, getTranslations, setRequestLocale } from 'next-intl/server';
import { JsonLd } from '@/components/JsonLd';
import type { SupportedLanguages } from '@/constants/i18n';
import { getPathname } from '@/i18n/navigation';
import { isClientFeatureEnabled } from '@/lib/client-feature-flags';
import { env } from '@/lib/env';
import { PUBLIC_PAGES } from '@/lib/public-pages';
import { buildSEOConfig, generateSEO } from '@/lib/seo';
import { landingClientMessages } from '@/landing/lib/clientMessages';

type Props = { params: Promise<{ locale: SupportedLanguages }> };

export function featurePage(
  feature: 'uptime' | 'replay' | 'errors' | 'vitals' | 'mcpServer',
  Content: ComponentType,
) {
  const { path } = PUBLIC_PAGES[feature];

  async function generateMetadata({ params }: Props): Promise<Metadata> {
    const { locale } = await params;
    setRequestLocale(locale);
    const t = await getTranslations(`landing.${feature}.hero`);
    return generateSEO(
      {
        ...(await buildSEOConfig(PUBLIC_PAGES[feature])),
        socialTitle: t('title'),
        socialDescription: t('lede'),
      },
      { locale },
    );
  }

  async function Page({ params }: Props) {
    const { locale } = await params;
    setRequestLocale(locale);
    if (!isClientFeatureEnabled('isCloud')) {
      redirect('/dashboards');
    }
    const [messages, t, tFeature] = await Promise.all([
      getMessages(),
      getTranslations(`landing.${feature}`),
      getTranslations('landing.feature'),
    ]);
    const breadcrumbs = {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        {
          '@type': 'ListItem',
          position: 1,
          name: tFeature('features'),
          item: `${env.PUBLIC_BASE_URL}${getPathname({ href: '/features', locale })}`,
        },
        {
          '@type': 'ListItem',
          position: 2,
          name: t('hero.eyebrow'),
          item: `${env.PUBLIC_BASE_URL}${getPathname({ href: path, locale })}`,
        },
      ],
    };
    return (
      <NextIntlClientProvider messages={landingClientMessages(messages, { [feature]: messages.landing[feature] })}>
        <JsonLd data={breadcrumbs} />
        <Content />
      </NextIntlClientProvider>
    );
  }

  return { generateMetadata, Page };
}
