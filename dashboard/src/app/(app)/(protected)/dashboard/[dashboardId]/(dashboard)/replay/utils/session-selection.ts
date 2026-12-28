import type { SessionReplay } from '@/entities/analytics/sessionReplays.entities';

type PickedSessions = ReadonlyMap<string, SessionReplay>;

type SessionSelectionInput = {
  sessions: SessionReplay[];
  sessionIdParam: string | undefined;
  pickedSessions: PickedSessions;
  fetchedLinked: SessionReplay | null | undefined;
};

/* How the selected session was chosen: by default, by the user from the list, or by a link */
export type SelectionOrigin = 'newest' | 'picked' | 'linked';

export type SessionSelection = {
  selectedSession: SessionReplay | null;
  origin: SelectionOrigin;
  isNotFound: boolean;
};

/* The session id the URL asks for, unless it names a session the user picked from the list */
export function getLinkedSessionId(
  sessionIdParam: string | undefined,
  pickedSessions: PickedSessions,
): string | undefined {
  if (sessionIdParam === undefined || pickedSessions.has(sessionIdParam)) return undefined;
  return sessionIdParam;
}

/*
 * The session to play: the one the URL names, else the newest. A session the URL names never falls
 * back to another one. fetchedLinked is undefined while it loads and null when it does not exist.
 */
export function resolveSessionSelection({
  sessions,
  sessionIdParam,
  pickedSessions,
  fetchedLinked,
}: SessionSelectionInput): SessionSelection {
  if (sessionIdParam === undefined) {
    return { selectedSession: sessions[0] ?? null, origin: 'newest', isNotFound: false };
  }

  const listed = sessions.find((session) => session.session_id === sessionIdParam);
  const picked = pickedSessions.get(sessionIdParam);

  if (picked) {
    return { selectedSession: listed ?? picked, origin: 'picked', isNotFound: false };
  }

  return {
    selectedSession: listed ?? fetchedLinked ?? null,
    origin: 'linked',
    isNotFound: !listed && fetchedLinked === null,
  };
}

/* Whether picking the session changes nothing. The address bar wins: the rendered selection lags it by a render. */
export function isSessionAlreadySelected(
  sessionId: string,
  urlSessionId: string | null,
  selectedSession: SessionReplay | null,
): boolean {
  return (urlSessionId ?? selectedSession?.session_id) === sessionId;
}

/* The session the URL names when the visible list has no row for it, so the list can pin it on top */
export function getPinnedSession(
  selectedSession: SessionReplay | null | undefined,
  origin: SelectionOrigin,
  visibleSessions: SessionReplay[],
): SessionReplay | null {
  if (!selectedSession || origin === 'newest') return null;
  const isVisible = visibleSessions.some((session) => session.session_id === selectedSession.session_id);
  return isVisible ? null : selectedSession;
}
