import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { LazySection } from '@/components/LazySection';

describe('LazySection', () => {
  it('marks the wrapper of a placeholder it has not swapped yet, so an idle embed can hold its animations', () => {
    const html = renderToStaticMarkup(
      <LazySection fallback={<span data-skeleton='' />}>
        <p>widget</p>
      </LazySection>,
    );
    expect(html).toBe('<div data-idle-hold=""><span data-skeleton=""></span></div>');
  });
});
