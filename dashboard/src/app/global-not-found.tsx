import type { Metadata } from 'next';
import { Inter, Inter_Tight } from 'next/font/google';
import { NextIntlClientProvider } from 'next-intl';
import { AppDocument } from '@/app/AppDocument';
import { BASE_METADATA } from '@/app/baseMetadata';
import { NotFoundView } from '@/components/NotFoundView';

// Turbopack also preloads this page's fonts on every landing page, so these are copies with preloading off
const robotoSans = Inter({
  variable: '--font-roboto-sans',
  subsets: ['latin'],
  weight: '400',
  preload: false,
});

const robotoMono = Inter_Tight({
  variable: '--font-roboto-mono',
  subsets: ['latin'],
  preload: false,
});

export const metadata: Metadata = {
  ...BASE_METADATA,
  title: 'Betterlytics',
};

export default function GlobalNotFound() {
  return (
    <AppDocument fontClassName={`${robotoSans.variable} ${robotoMono.variable}`}>
      <NextIntlClientProvider>
        <NotFoundView />
      </NextIntlClientProvider>
    </AppDocument>
  );
}
