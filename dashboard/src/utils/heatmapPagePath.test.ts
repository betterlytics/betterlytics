import { describe, it, expect } from 'vitest';
import { fillPagePath, matchPagePath, matchesPagePath, pathnameOf } from '@/utils/heatmapPagePath';

describe('matchPagePath', () => {
  it('reads the wildcard values from a real page', () => {
    expect(matchPagePath('/profile/*/posts', '/profile/betterlytics/posts')).toEqual(['betterlytics']);
    expect(matchPagePath('/*/a/*/b', '/x/a/y/z/b')).toEqual(['x', 'y/z']);
    expect(matchPagePath('/docs/*', '/docs/guide/install')).toEqual(['guide/install']);
    expect(matchPagePath('/pricing', '/pricing')).toEqual([]);
    expect(matchPagePath('/profile/*/posts', '/settings')).toBeNull();
  });
});

describe('matchesPagePath', () => {
  it('matches literally without wildcards', () => {
    expect(matchesPagePath('/pricing', '/pricing')).toBe(true);
    expect(matchesPagePath('/pricing', '/pricing/')).toBe(false);
    expect(matchesPagePath('/pricing', '/about')).toBe(false);
    expect(matchesPagePath('/', '/')).toBe(true);
  });

  it('lets a wildcard stand for one or more characters', () => {
    expect(matchesPagePath('/profile/*/posts', '/profile/betterlytics/posts')).toBe(true);
    expect(matchesPagePath('/profile/*/posts', '/profile/a/b/posts')).toBe(true);
    expect(matchesPagePath('/profile/*/posts', '/profile//posts')).toBe(false);
    expect(matchesPagePath('/profile/*/posts', '/profile/betterlytics')).toBe(false);
    expect(matchesPagePath('/profile/*/posts', '/settings')).toBe(false);
    expect(matchesPagePath('/docs/*', '/docs/guide/install')).toBe(true);
    expect(matchesPagePath('/docs/*', '/docs/')).toBe(false);
    expect(matchesPagePath('/*/a/*/b', '/x/a/y/b')).toBe(true);
    expect(matchesPagePath('/*/a/*/b', '/x/a/b')).toBe(false);
  });
});

describe('fillPagePath', () => {
  it('takes the values of a page sharing the pattern from its address', () => {
    const pagesAddress = 'https://app.example.com/dashboard/abc123/pages?tab=new';
    expect(fillPagePath('/dashboard/*/referrers', '/dashboard/*/pages', pagesAddress)).toBe(
      '/dashboard/abc123/referrers',
    );
    expect(fillPagePath('/dashboard/*', '/dashboard/*/pages', pagesAddress)).toBe('/dashboard/abc123');
    expect(fillPagePath('/dashboard/*/pages', '/dashboard/*', 'https://app.example.com/dashboard/abc123')).toBe(
      '/dashboard/abc123/pages',
    );
  });

  it('fills the wildcards as far as the text before them is shared', () => {
    expect(
      fillPagePath('/org/*/project/*/settings', '/org/*/members', 'https://example.com/org/acme/members'),
    ).toBe('/org/acme/project/*/settings');
    expect(
      fillPagePath(
        '/org/*/project/*/settings',
        '/org/*/project/*/files',
        'https://example.com/org/acme/project/42/files',
      ),
    ).toBe('/org/acme/project/42/settings');
  });

  it('gives nothing for another pattern, a page that is not one of its pattern, or a value across segments', () => {
    expect(fillPagePath('/blog/*', '/news/*', 'https://example.com/news/launch')).toBeNull();
    expect(
      fillPagePath('/dashboard/*/referrers', '/dashboard/*/pages', 'https://example.com/dashboard/abc/settings'),
    ).toBeNull();
    expect(fillPagePath('/docs/*/edit', '/docs/*', 'https://example.com/docs/guide/install')).toBeNull();
    expect(fillPagePath('/pricing', '/pricing', 'https://example.com/pricing')).toBeNull();
  });
});

describe('pathnameOf', () => {
  it('drops the query string and encodes like the tracker', () => {
    expect(pathnameOf('/profile/betterlytics/posts?tab=new')).toBe('/profile/betterlytics/posts');
    expect(pathnameOf('/profil/søren')).toBe('/profil/s%C3%B8ren');
  });
});
