'use client';

import { startTransition, useMemo, useOptimistic, useState } from 'react';
import { useBAQueryParams } from '@/trpc/hooks';
import { trpc } from '@/trpc/client';
import type { SessionReplay } from '@/entities/analytics/sessionReplays.entities';
import { useUrlSearchParam } from '@/hooks/use-sync-url-filters';
import {
  getLinkedSessionId,
  isSessionAlreadySelected,
  resolveSessionSelection,
  type SelectionOrigin,
} from '@/app/(app)/(protected)/dashboard/[dashboardId]/(dashboard)/replay/utils/session-selection';

export type UseSessionManagerReturn = {
  sessions: SessionReplay[];
  selectedSession: SessionReplay | null;
  selectionOrigin: SelectionOrigin;
  isLinkedSessionNotFound: boolean;
  isLoading: boolean;
  error: string | null;
  selectSession: (session: SessionReplay) => void;
  fetchNextPage: () => void;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
};

const PAGE_SIZE = 20;

export function useSessionManager(): UseSessionManagerReturn {
  const [pickedSessions, setPickedSessions] = useState<ReadonlyMap<string, SessionReplay>>(() => new Map());
  const [sessionIdParam, setSessionIdParam] = useUrlSearchParam('sessionId');
  // A pick shows at once; the URL behind it reaches sessionIdParam a render later
  const [shownSessionId, showSessionId] = useOptimistic(sessionIdParam);
  const { input, options } = useBAQueryParams();

  const sessionQuery = trpc.sessionReplays.list.useInfiniteQuery(
    { ...input, limit: PAGE_SIZE },
    {
      ...options,
      initialCursor: 0,
      getNextPageParam: (lastPage, _allPages, lastPageParam) =>
        lastPage.length < PAGE_SIZE ? undefined : (lastPageParam ?? 0) + PAGE_SIZE,
    },
  );

  const sessions = useMemo(() => sessionQuery.data?.pages.flatMap((page) => page) ?? [], [sessionQuery.data]);

  // A session id in the URL that the user didn't pick from the list came from a link; an empty one is malformed
  const linkedSessionId = getLinkedSessionId(shownSessionId, pickedSessions);

  const linkedSessionQuery = trpc.sessionReplays.byId.useQuery(
    { dashboardId: input.dashboardId, sessionId: linkedSessionId ?? '' },
    { enabled: linkedSessionId !== undefined },
  );

  const { selectedSession, origin, isNotFound } = useMemo(
    () =>
      resolveSessionSelection({
        sessions,
        sessionIdParam: shownSessionId,
        pickedSessions,
        fetchedLinked: linkedSessionQuery.data,
      }),
    [sessions, shownSessionId, pickedSessions, linkedSessionQuery.data],
  );

  const selectSession = (session: SessionReplay) => {
    const urlSessionId = new URLSearchParams(window.location.search).get('sessionId');
    if (isSessionAlreadySelected(session.session_id, urlSessionId, selectedSession)) {
      return;
    }
    setPickedSessions((previous) => new Map(previous).set(session.session_id, session));
    startTransition(() => {
      showSessionId(session.session_id);
      setSessionIdParam(session.session_id);
    });
  };

  const linkedSessionError = origin === 'linked' && !selectedSession ? linkedSessionQuery.error : null;

  return {
    sessions,
    selectedSession,
    selectionOrigin: origin,
    isLinkedSessionNotFound: isNotFound,
    isLoading: sessionQuery.isLoading,
    error: (sessionQuery.error ?? linkedSessionError)?.message ?? null,
    selectSession,
    fetchNextPage: () => {
      if (sessionQuery.hasNextPage && !sessionQuery.isFetchingNextPage) void sessionQuery.fetchNextPage();
    },
    hasNextPage: sessionQuery.hasNextPage ?? false,
    isFetchingNextPage: sessionQuery.isFetchingNextPage,
  };
}
