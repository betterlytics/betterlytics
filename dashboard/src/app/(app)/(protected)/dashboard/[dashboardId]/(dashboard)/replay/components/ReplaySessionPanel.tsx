'use client';

import { SessionReplayList } from '../SessionReplayList';
import type { UseSessionManagerReturn } from '../hooks/useSessionManager';

type ReplaySessionPanelProps = {
  sessionManager: UseSessionManagerReturn;
  onSelectSession: (session: Parameters<UseSessionManagerReturn['selectSession']>[0]) => void;
};

export function ReplaySessionPanel({ sessionManager, onSelectSession }: ReplaySessionPanelProps) {
  return (
    <div className='min-h-0'>
      <SessionReplayList
        sessions={sessionManager.sessions}
        selectedSession={sessionManager.selectedSession}
        selectionOrigin={sessionManager.selectionOrigin}
        onSelect={onSelectSession}
        onLoadMore={sessionManager.fetchNextPage}
        isFetchingMore={sessionManager.isFetchingNextPage}
        hasNextPage={sessionManager.hasNextPage}
        isLoadingInitial={sessionManager.isLoading}
      />
    </div>
  );
}
