import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { NextIntlClientProvider } from 'next-intl';
import type { DashboardApiKey } from '@/entities/dashboard/dashboardApiKey.entities';
import { ApiKeyList } from './ApiKeyList';
import en from '../../../../../../../../../messages/en.json';
import da from '../../../../../../../../../messages/da.json';

vi.mock('@/app/actions/dashboard/dashboardApiKey.action', () => ({ revokeDashboardApiKeyAction: vi.fn() }));

const MESSAGES = { en, da };

const KEY: DashboardApiKey = {
  id: 'key-1',
  name: 'Reports',
  lastFour: 'a1b2',
  createdAt: new Date('2026-11-01'),
  lastUsedAt: null,
  expiresAt: null,
  creator: { name: 'Mia Holm', email: 'mia@example.com', deletedAt: null, hasAccess: true },
};

function creatorLine(creator: DashboardApiKey['creator'], locale: keyof typeof MESSAGES = 'en') {
  const html = renderToStaticMarkup(
    <NextIntlClientProvider locale={locale} messages={MESSAGES[locale]}>
      <ApiKeyList dashboardId='dash-1' keys={[{ ...KEY, creator }]} />
    </NextIntlClientProvider>,
  );
  return html.match(/<p class="text-muted-foreground[^"]*text-xs[^"]*">(.*?)<\/p>/)![1];
}

describe('ApiKeyList', () => {
  it('names a creator who still has access, whatever their role', () => {
    expect(creatorLine(KEY.creator)).toBe('By Mia Holm');
  });

  it('marks a creator who no longer has access, outside the part that shortens', () => {
    expect(creatorLine({ ...KEY.creator!, hasAccess: false })).toBe(
      '<span class="truncate">By Mia Holm</span>, no longer has access',
    );
    expect(creatorLine({ ...KEY.creator!, hasAccess: false }, 'da')).toBe(
      '<span class="truncate">Af Mia Holm</span>, har ikke længere adgang',
    );
  });

  it('shows the email of a creator without a name', () => {
    expect(creatorLine({ ...KEY.creator!, name: null, hasAccess: false })).toBe(
      '<span class="truncate">By mia@example.com</span>, no longer has access',
    );
  });

  it.each([
    ['a deleted account', { ...KEY.creator!, deletedAt: new Date('2026-12-01'), hasAccess: false }],
    ['a user row that is gone', null],
  ])('shows %s as a deleted user without the mark', (_, creator) => {
    expect(creatorLine(creator)).toBe('By Deleted user');
  });
});
