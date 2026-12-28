import { describe, expect, it } from 'vitest';
import { keepSearchParams, preserveSearchParams, setSearchParam } from '@/utils/searchParams';

describe('preserveSearchParams', () => {
  it('carries the current params over to a link without its own', () => {
    expect(preserveSearchParams('/dashboard/d1/pages', 'interval=7d&filters=abc')).toBe(
      '/dashboard/d1/pages?interval=7d&filters=abc',
    );
  });

  it('leaves the link untouched when there are no current params', () => {
    expect(preserveSearchParams('/dashboard/d1/pages', '')).toBe('/dashboard/d1/pages');
  });

  it('drops the page-specific params', () => {
    expect(
      preserveSearchParams(
        '/dashboard/d1/pages',
        'interval=7d&occurrence=1&tab=a&sessionId=5&path=%2F&device=mobile&capture=9',
      ),
    ).toBe('/dashboard/d1/pages?interval=7d');
  });

  it('keeps the current params next to the ones the link carries', () => {
    expect(preserveSearchParams('/dashboard/d1/replay?sessionId=5', 'interval=7d&filters=abc')).toBe(
      '/dashboard/d1/replay?interval=7d&filters=abc&sessionId=5',
    );
  });

  it('lets a param the link carries win over the current one', () => {
    expect(preserveSearchParams('/dashboard/d1/replay?sessionId=5&interval=24h', 'interval=7d&sessionId=1')).toBe(
      '/dashboard/d1/replay?interval=24h&sessionId=5',
    );
  });

  it('keeps the hash', () => {
    expect(preserveSearchParams('/dashboard/d1/pages#top', 'interval=7d')).toBe(
      '/dashboard/d1/pages?interval=7d#top',
    );
  });
});

describe('setSearchParam', () => {
  it('adds the param next to the current ones', () => {
    expect(setSearchParam('?interval=7d', 'sessionId', '5')).toBe('?interval=7d&sessionId=5');
  });

  it('replaces the value the param has', () => {
    expect(setSearchParam('?sessionId=1&interval=7d', 'sessionId', '5')).toBe('?sessionId=5&interval=7d');
  });

  it('removes the param for an empty value', () => {
    expect(setSearchParam('?sessionId=1&interval=7d', 'sessionId', undefined)).toBe('?interval=7d');
    expect(setSearchParam('?sessionId=1&interval=7d', 'sessionId', '')).toBe('?interval=7d');
  });

  it('is null when the query already holds the value', () => {
    expect(setSearchParam('?sessionId=5', 'sessionId', '5')).toBeNull();
    expect(setSearchParam('', 'sessionId', undefined)).toBeNull();
  });
});

describe('keepSearchParams', () => {
  it('drops every param but the named ones', () => {
    expect(
      keepSearchParams(
        'https://app.test/dashboard/d1/errors/detail/f1?interval=7d&queryFilters=%5B%5D&occurrence=3',
        ['occurrence'],
      ),
    ).toBe('https://app.test/dashboard/d1/errors/detail/f1?occurrence=3');
  });

  it('keeps several named params, in the order they are named', () => {
    expect(
      keepSearchParams('https://app.test/errors/detail/f1?occurrence=3&queryFilters=%5B%5D&interval=7d', [
        'interval',
        'occurrence',
      ]),
    ).toBe('https://app.test/errors/detail/f1?interval=7d&occurrence=3');
  });

  it('is the bare address when none of the named params are set', () => {
    expect(keepSearchParams('https://app.test/dashboard/d1/errors/detail/f1?interval=7d', ['occurrence'])).toBe(
      'https://app.test/dashboard/d1/errors/detail/f1',
    );
  });

  it('leaves an address without params untouched', () => {
    expect(keepSearchParams('https://app.test/dashboard/d1/errors/detail/f1', ['occurrence'])).toBe(
      'https://app.test/dashboard/d1/errors/detail/f1',
    );
  });
});
