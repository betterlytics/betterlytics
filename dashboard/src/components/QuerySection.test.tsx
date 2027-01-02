import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { QuerySection, type QueryLike } from '@/components/QuerySection';

const HOLD = '**:[animation-play-state:paused]!';

function fallbackClasses(query: QueryLike<string>) {
  const html = renderToStaticMarkup(
    <QuerySection query={query} fallback={<span data-skeleton='' />}>
      {(data) => <p>{data}</p>}
    </QuerySection>,
  );
  const wrapper = html.match(/<div class="([^"]*)"><span data-skeleton=""><\/span><\/div>/);
  expect(wrapper).not.toBeNull();
  return wrapper![1].split(/\s+/);
}

describe('QuerySection fallback', () => {
  it('keeps animating while it is the visible loading state', () => {
    const classes = fallbackClasses({ isPending: true, isFetching: true, data: undefined });
    expect(classes).not.toContain('opacity-0');
    expect(classes).not.toContain(HOLD);
  });

  it('stops animating once it has faded out behind loaded data', () => {
    const classes = fallbackClasses({ isPending: false, isFetching: false, data: 'loaded' });
    expect(classes).toContain('opacity-0');
    expect(classes).toContain(HOLD);
  });
});
