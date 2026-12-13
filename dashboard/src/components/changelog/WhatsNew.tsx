import { getLocale } from 'next-intl/server';
import { getWhatsNewEntries } from '@/content/changelog';
import { isClientFeatureEnabled } from '@/lib/client-feature-flags';
import { ChangelogModal } from './ChangelogModal';

export async function WhatsNew() {
  if (!isClientFeatureEnabled('enableChangelog')) {
    return null;
  }
  const locale = await getLocale();
  return <ChangelogModal entries={getWhatsNewEntries(locale)} />;
}
