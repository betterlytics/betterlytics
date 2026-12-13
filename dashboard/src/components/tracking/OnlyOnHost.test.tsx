import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { OnlyOnHost } from './OnlyOnHost';

describe('OnlyOnHost', () => {
  it('leaves its children out of server-rendered HTML', () => {
    const html = renderToStaticMarkup(
      <OnlyOnHost host='betterlytics.io'>
        <span>tracker</span>
      </OnlyOnHost>,
    );
    expect(html).toBe('');
  });
});
