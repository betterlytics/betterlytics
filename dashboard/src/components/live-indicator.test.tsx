import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { LiveIndicator } from '@/components/live-indicator';

describe('LiveIndicator', () => {
  it('marks its root, so an idle embed can hold the pulse and the ping inside it', () => {
    const html = renderToStaticMarkup(<LiveIndicator />);
    const root = html.match(/^<div\b[^>]*>/)?.[0] ?? '';
    expect(root).toContain('data-idle-hold=""');
    expect(html.match(/animate-(pulse|ping)/g)).toEqual(['animate-pulse', 'animate-ping']);
  });
});
