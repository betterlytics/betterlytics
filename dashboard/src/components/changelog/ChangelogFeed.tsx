'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { CHANGELOG_ITEM_TYPES, type ChangelogItemType } from '@/entities/system/changelog.entities';
import { cn } from '@/lib/utils';
import styles from './changelog.module.css';

type ChangelogFilter = 'all' | ChangelogItemType;

const FILTERS: readonly ChangelogFilter[] = ['all', ...CHANGELOG_ITEM_TYPES];

function isFilter(value: string | null): value is ChangelogFilter {
  return FILTERS.includes(value as ChangelogFilter);
}

type ChangelogFeedProps = {
  labels: Record<ChangelogFilter, string> & { group: string };
  children: ReactNode;
};

/** The entries are rendered on the server; a filter only hides the ones of other types. */
export function ChangelogFeed({ labels, children }: ChangelogFeedProps) {
  const [filter, setFilter] = useState<ChangelogFilter>('all');

  useEffect(() => {
    const fromUrl = new URLSearchParams(window.location.search).get('type');
    if (isFilter(fromUrl)) {
      setFilter(fromUrl);
    }
  }, []);

  const selectFilter = (next: ChangelogFilter) => {
    setFilter(next);
    const url = new URL(window.location.href);
    if (next === 'all') {
      url.searchParams.delete('type');
    } else {
      url.searchParams.set('type', next);
    }
    window.history.replaceState(window.history.state, '', url);
  };

  return (
    <div className='space-y-10'>
      <div
        role='group'
        aria-label={labels.group}
        className='bg-muted text-muted-foreground inline-flex h-9 items-center rounded-lg p-[3px]'
      >
        {FILTERS.map((option) => (
          <button
            key={option}
            type='button'
            aria-pressed={filter === option}
            onClick={() => selectFilter(option)}
            className={cn(
              'focus-visible:ring-ring/50 inline-flex h-full cursor-pointer items-center rounded-md px-3 text-sm font-medium whitespace-nowrap transition-[color,box-shadow] focus-visible:ring-[3px] focus-visible:outline-none',
              filter === option
                ? 'bg-background text-foreground dark:bg-input/30 shadow-sm'
                : 'hover:text-foreground',
            )}
          >
            {labels[option]}
          </button>
        ))}
      </div>
      <div data-filter={filter} className={styles.feed}>
        {children}
      </div>
    </div>
  );
}
