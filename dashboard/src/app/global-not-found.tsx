import type { Metadata } from 'next';
import { getLocale } from 'next-intl/server';
import { BASE_METADATA } from '@/app/baseMetadata';
import { LANDING_VIEWPORT, LandingDocument } from '@/landing/components/page/landingDocument';
import { NotFoundView } from '@/landing/components/page/notFoundView';

export const metadata: Metadata = BASE_METADATA;
export const viewport = LANDING_VIEWPORT;

export default async function GlobalNotFound() {
  return (
    <LandingDocument locale={await getLocale()}>
      <NotFoundView />
    </LandingDocument>
  );
}
