import { describe, expect, it } from 'vitest';
import { checkChangelogItem, parseNameStatus } from './changelog-check.mjs';

describe('checkChangelogItem', () => {
  const ITEM = 'dashboard/src/content/changelog/items/a-thing.json';
  const modified = (file: string) => ({ status: 'M', file });
  const added = (file: string) => ({ status: 'A', file });

  it('fails a user-facing change with no item and no label', () => {
    for (const file of [
      'dashboard/src/components/Thing.tsx',
      'dashboard/messages/da.json',
      'dashboard/public/images/thing.png',
      'static/analytics.js',
      'backend/src/main.rs',
    ]) {
      expect(checkChangelogItem([modified(file)], [])).toMatchObject({ passes: false, userFacing: [file] });
    }
  });

  it('passes a user-facing change that adds an item or is labelled no-changelog', () => {
    const change = modified('dashboard/src/components/Thing.tsx');
    expect(checkChangelogItem([change, added(ITEM)], []).passes).toBe(true);
    expect(checkChangelogItem([change], ['bug', 'no-changelog']).passes).toBe(true);
  });

  it('does not count an edited item as a new one', () => {
    expect(checkChangelogItem([modified('dashboard/src/app/page.tsx'), modified(ITEM)], []).passes).toBe(false);
  });

  it('passes changes users never see', () => {
    const changes = [
      'dashboard/src/components/Thing.test.tsx',
      'dashboard/src/test/fixtures.ts',
      'dashboard/src/content/changelog/README.md',
      'dashboard/src/content/blog/posts/a-post.mdx',
      'dashboard/public/blog/a-post/cover.png',
      ITEM,
      'dashboard/public/changelog/a-thing/screen.png',
      'dashboard/prisma/schema.prisma',
      'backend/Cargo.toml',
      'docs/pages/index.mdx',
      '.github/workflows/pr-checks.yml',
    ].map(modified);
    expect(checkChangelogItem(changes, [])).toMatchObject({ passes: true, userFacing: [] });
  });

  it('reads git diff --name-status -z output', () => {
    expect(parseNameStatus('M\0dashboard/src/a.ts\0A\0dashboard/src/app/(app)/[locale]/b.tsx\0')).toEqual([
      { status: 'M', file: 'dashboard/src/a.ts' },
      { status: 'A', file: 'dashboard/src/app/(app)/[locale]/b.tsx' },
    ]);
  });
});
