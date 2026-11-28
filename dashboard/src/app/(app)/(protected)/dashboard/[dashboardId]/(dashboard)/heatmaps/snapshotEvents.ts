import { EventType, type eventWithTime } from '@rrweb/types';

/** The events from the first Meta on, which a full snapshot must follow */
export function snapshotEvents(events: eventWithTime[]): eventWithTime[] | null {
  const start = events.findIndex((event) => event.type === EventType.Meta);
  if (start === -1 || events[start + 1]?.type !== EventType.FullSnapshot) return null;
  return events.slice(start);
}
