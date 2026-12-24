import { beforeEach, describe, expect, it, vi } from 'vitest';
import { type Dispatch, type ReactElement, type SetStateAction } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { NextIntlClientProvider } from 'next-intl';
import { toast } from 'sonner';
import { useNotifyFiltersUpdated } from '@/components/filters/filtersUpdatedToast';
import { MAX_FILTER_ROWS, type QueryFilter } from '@/entities/analytics/filter.entities';
import en from '../../../messages/en.json';

const state = vi.hoisted(() => ({ applied: [] as QueryFilter[] }));

vi.mock('sonner', () => ({ toast: Object.assign(vi.fn(), { dismiss: vi.fn(), warning: vi.fn() }) }));
vi.mock('@/contexts/QueryFiltersContextProvider', () => {
  const setQueryFilters: Dispatch<SetStateAction<QueryFilter[]>> = (update) => {
    state.applied = typeof update === 'function' ? update(state.applied) : update;
  };
  return { useQueryFiltersContext: () => ({ queryFilters: state.applied, setQueryFilters }) };
});

type Notify = ReturnType<typeof useNotifyFiltersUpdated>;

function notifier() {
  const captured: { notify?: Notify } = {};
  function Capture() {
    captured.notify = useNotifyFiltersUpdated();
    return null;
  }
  renderToStaticMarkup(
    <NextIntlClientProvider locale='en' messages={en}>
      <Capture />
    </NextIntlClientProvider>,
  );
  return captured.notify!;
}

const filters = (count: number, name: string): QueryFilter[] =>
  Array.from({ length: count }, (_, index) => ({
    id: `${name}-${index}`,
    column: 'url',
    operator: '=',
    values: [`/${name}-${index}`],
  }));

const pressUndo = () => {
  const [content] = vi.mocked(toast).mock.calls.at(-1)!;
  (content as ReactElement<{ onUndo: () => void }>).props.onUndo();
};

describe('undo on the filters updated toast', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    state.applied = [];
  });

  it('restores the filters the toast removed', () => {
    const removed = filters(3, 'old');
    notifier()(removed, []);
    pressUndo();
    expect(state.applied).toEqual(removed);
    expect(toast.warning).not.toHaveBeenCalled();
  });

  it('stops at the filter limit and warns when filters added since leave no room for all of them', () => {
    const removed = filters(8, 'old');
    const addedSince = filters(3, 'new');
    notifier()(removed, []);
    state.applied = addedSince;
    pressUndo();
    expect(state.applied).toHaveLength(MAX_FILTER_ROWS);
    expect(state.applied).toEqual([...addedSince, ...removed.slice(0, MAX_FILTER_ROWS - addedSince.length)]);
    expect(toast.warning).toHaveBeenCalledWith(
      `You can apply up to ${MAX_FILTER_ROWS} filters. Remove one to add another.`,
    );
  });
});
