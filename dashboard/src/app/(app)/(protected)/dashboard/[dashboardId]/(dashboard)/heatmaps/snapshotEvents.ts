import { EventType, type eventWithTime } from '@rrweb/types';
import { SNAPSHOT_SETTLE_MS } from '@/entities/analytics/clickHeatmap.entities';

/** The first full snapshot with its Meta, plus what changed in the moments after it, up to the next page */
export function snapshotEvents(events: eventWithTime[]): eventWithTime[] | null {
  const start = events.findIndex((event) => event.type === EventType.Meta);
  if (start === -1 || events[start + 1]?.type !== EventType.FullSnapshot) return null;

  const until = events[start].timestamp + SNAPSHOT_SETTLE_MS;
  const slice = events.slice(start, start + 2);
  for (const event of events.slice(start + 2)) {
    if (event.type === EventType.Meta || event.timestamp > until) break;
    slice.push(event);
  }
  return slice;
}
