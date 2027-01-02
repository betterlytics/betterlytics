import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { createTranslator, NextIntlClientProvider } from 'next-intl';
import { FilterBand } from '@/components/filters/FilterBand';
import { TooltipProvider } from '@/components/ui-extended/tooltip';
import { SUPPORTED_LANGUAGES } from '@/constants/i18n';
import en from '../../../messages/en.json';

function render(activeCount: number) {
  return renderToStaticMarkup(
    <NextIntlClientProvider locale='en' messages={en}>
      <TooltipProvider>
        <FilterBand
          pills={['a', 'b', 'c'].map((id) => (
            <span key={id} data-filter-pill={id} />
          ))}
          pillsKey='abc'
          activeCount={activeCount}
          label='Active filters'
          onClearAll={() => {}}
          editorOpen={false}
          onToggleEditor={() => {}}
          action={<button type='button' disabled />}
        />
      </TooltipProvider>
    </NextIntlClientProvider>,
  );
}

describe('FilterBand', () => {
  it('counts the filters that apply on the page, which can be fewer than the pills', () => {
    const html = render(2);
    expect(html.match(/data-filter-pill=/g)).toHaveLength(3);
    expect(html).toContain('aria-label="Edit filters (2 active)"');
    expect(html).toContain('<number-flow-react');
  });

  it('shows no count badge when no filter applies on the page', () => {
    expect(render(0)).not.toContain('<number-flow-react');
  });

  it('keeps its own title off the action beside the toggle', () => {
    expect(render(2)).toMatch(/<span data-band-control="" title=""/);
  });
});

describe('the "+N more" label', () => {
  it.each(SUPPORTED_LANGUAGES)('has one wording for every count in %s', async (locale) => {
    // Its width feeds back into the count, so a wording that changes with the count can loop the fold
    const { default: messages } = await import(`../../../messages/${locale}.json`);
    const t = createTranslator({ locale, messages, namespace: 'components.filters' });
    const wordings = [1, 2, 5, 11, 21, 100].map((count) =>
      t.markup('pillMoreValues', { count, word: (chunks) => chunks }).replace(/\d+/, '#'),
    );
    expect(new Set(wordings).size).toBe(1);
  });
});
