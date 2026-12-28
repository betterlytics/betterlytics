import { describe, expect, it } from 'vitest';
import {
  getLinkedSessionId,
  getPinnedSession,
  isSessionAlreadySelected,
  resolveSessionSelection,
} from '@/app/(app)/(protected)/dashboard/[dashboardId]/(dashboard)/replay/utils/session-selection';
import type { SessionReplay } from '@/entities/analytics/sessionReplays.entities';

function replay(sessionId: string, startUrl = `https://example.com/${sessionId}`): SessionReplay {
  return {
    site_id: 'site-1',
    session_id: sessionId,
    visitor_id: '1',
    started_at: new Date('2026-12-01T10:00:00Z'),
    ended_at: new Date('2026-12-01T10:01:00Z'),
    duration: 60,
    date: '2026-12-01',
    size_bytes: 1,
    event_count: 1,
    s3_prefix: '',
    start_url: startUrl,
    device_type: '',
    browser: '',
    os: '',
    error_count: 0,
    rage_click_count: 0,
  };
}

function pickedMap(...picked: SessionReplay[]) {
  return new Map(picked.map((session) => [session.session_id, session]));
}

const newest = replay('3');
const middle = replay('2');
const oldest = replay('1');
const sessions = [newest, middle, oldest];

function select(input: Partial<Parameters<typeof resolveSessionSelection>[0]>) {
  return resolveSessionSelection({
    sessions,
    sessionIdParam: undefined,
    pickedSessions: pickedMap(),
    fetchedLinked: undefined,
    ...input,
  });
}

describe('getLinkedSessionId', () => {
  it('is the id in the URL when the user did not pick that session', () => {
    expect(getLinkedSessionId('2', pickedMap())).toBe('2');
    expect(getLinkedSessionId('1', pickedMap(middle))).toBe('1');
  });

  it('is undefined without an id in the URL', () => {
    expect(getLinkedSessionId(undefined, pickedMap())).toBeUndefined();
    expect(getLinkedSessionId(undefined, pickedMap(middle))).toBeUndefined();
  });

  it('is undefined when the URL names a session the user picked', () => {
    expect(getLinkedSessionId('2', pickedMap(middle))).toBeUndefined();
  });

  it('keeps an empty id, so it resolves as not found', () => {
    expect(getLinkedSessionId('', pickedMap())).toBe('');
  });
});

describe('resolveSessionSelection', () => {
  it('selects the newest session without an id in the URL', () => {
    expect(select({})).toEqual({ selectedSession: newest, origin: 'newest', isNotFound: false });
  });

  it('selects nothing while the list is empty', () => {
    expect(select({ sessions: [] }).selectedSession).toBeNull();
  });

  it('selects a linked session from the list', () => {
    expect(select({ sessionIdParam: '1' })).toEqual({
      selectedSession: oldest,
      origin: 'linked',
      isNotFound: false,
    });
  });

  it('selects a linked session outside the list once it is fetched', () => {
    const outside = replay('99');

    expect(select({ sessionIdParam: '99', fetchedLinked: outside })).toEqual({
      selectedSession: outside,
      origin: 'linked',
      isNotFound: false,
    });
  });

  it('prefers the list copy of a linked session over the fetched one', () => {
    const fetched = replay('1', 'https://example.com/fetched');

    expect(select({ sessionIdParam: '1', fetchedLinked: fetched }).selectedSession).toBe(oldest);
  });

  it('never falls back to another session while a linked one is loading', () => {
    expect(select({ sessionIdParam: '99' })).toEqual({
      selectedSession: null,
      origin: 'linked',
      isNotFound: false,
    });
  });

  it('reports a linked session that does not exist as not found', () => {
    expect(select({ sessionIdParam: '99', fetchedLinked: null })).toEqual({
      selectedSession: null,
      origin: 'linked',
      isNotFound: true,
    });
  });

  it('treats an empty id as a link, never as no id', () => {
    expect(select({ sessionIdParam: '' })).toEqual({ selectedSession: null, origin: 'linked', isNotFound: false });
    expect(select({ sessionIdParam: '', fetchedLinked: null })).toEqual({
      selectedSession: null,
      origin: 'linked',
      isNotFound: true,
    });
  });

  it('finds a linked session in the list even when the fetch came back empty', () => {
    expect(select({ sessionIdParam: '1', fetchedLinked: null })).toEqual({
      selectedSession: oldest,
      origin: 'linked',
      isNotFound: false,
    });
  });

  it('selects a picked session when the URL names it', () => {
    expect(select({ sessionIdParam: '2', pickedSessions: pickedMap(middle) })).toEqual({
      selectedSession: middle,
      origin: 'picked',
      isNotFound: false,
    });
  });

  it('keeps a picked session selected after it leaves the list', () => {
    expect(select({ sessions: [newest], sessionIdParam: '2', pickedSessions: pickedMap(middle) })).toEqual({
      selectedSession: middle,
      origin: 'picked',
      isNotFound: false,
    });
  });

  it('prefers the list copy of a picked session', () => {
    const stale = replay('2', 'https://example.com/stale');

    expect(select({ sessionIdParam: '2', pickedSessions: pickedMap(stale) }).selectedSession).toBe(middle);
  });

  it('follows the URL back to an earlier pick', () => {
    const picks = pickedMap(middle, oldest);

    expect(select({ sessionIdParam: '1', pickedSessions: picks }).selectedSession).toBe(oldest);
    expect(select({ sessionIdParam: '2', pickedSessions: picks }).selectedSession).toBe(middle);
  });

  it('follows the URL to a session the user did not pick', () => {
    expect(select({ sessionIdParam: '1', pickedSessions: pickedMap(middle) })).toEqual({
      selectedSession: oldest,
      origin: 'linked',
      isNotFound: false,
    });
  });

  it('ignores a pick the URL does not name', () => {
    expect(select({ pickedSessions: pickedMap(middle) })).toEqual({
      selectedSession: newest,
      origin: 'newest',
      isNotFound: false,
    });
  });

  it('does not mistake an object property name in the URL for a pick', () => {
    expect(select({ sessionIdParam: 'constructor', fetchedLinked: null })).toEqual({
      selectedSession: null,
      origin: 'linked',
      isNotFound: true,
    });
  });
});

describe('isSessionAlreadySelected', () => {
  it('is true for the session the address bar names', () => {
    expect(isSessionAlreadySelected('2', '2', middle)).toBe(true);
  });

  it('lets the address bar win over a selection that has not caught up', () => {
    expect(isSessionAlreadySelected('2', '1', middle)).toBe(false);
    expect(isSessionAlreadySelected('1', '1', middle)).toBe(true);
  });

  it('falls back to the selected session without an id in the address bar', () => {
    expect(isSessionAlreadySelected('3', null, newest)).toBe(true);
    expect(isSessionAlreadySelected('2', null, newest)).toBe(false);
    expect(isSessionAlreadySelected('2', null, null)).toBe(false);
  });
});

describe('getPinnedSession', () => {
  it('pins a linked session when the visible list does not hold it', () => {
    expect(getPinnedSession(oldest, 'linked', [newest, middle])).toBe(oldest);
  });

  it('pins a picked session when the visible list does not hold it', () => {
    expect(getPinnedSession(oldest, 'picked', [newest, middle])).toBe(oldest);
  });

  it('pins nothing when the selected session is visible', () => {
    expect(getPinnedSession(middle, 'linked', sessions)).toBeNull();
  });

  it('does not pin the newest session selected by default when a filter hides it', () => {
    expect(getPinnedSession(newest, 'newest', [middle, oldest])).toBeNull();
  });

  it('pins nothing without a selected session', () => {
    expect(getPinnedSession(null, 'linked', sessions)).toBeNull();
  });
});
