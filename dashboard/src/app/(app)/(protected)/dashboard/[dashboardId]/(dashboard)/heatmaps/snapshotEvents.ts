import { EventType, type eventWithTime } from '@rrweb/types';

/** The events from the first Meta on, which a full snapshot must follow */
export function snapshotEvents(events: eventWithTime[]): eventWithTime[] | null {
  const start = events.findIndex((event) => event.type === EventType.Meta);
  if (start === -1 || events[start + 1]?.type !== EventType.FullSnapshot) return null;
  return events.slice(start);
}

/** The height of the window the page was captured in */
export function windowHeight(events: eventWithTime[]): number {
  return events.find((event) => event.type === EventType.Meta)!.data.height;
}

/**
 * The events in a window tall enough to fill the canvas when the page is scaled to its width. The
 * captured desktop window is only a thin strip on a phone.
 */
export function fillCanvasHeight(
  events: eventWithTime[],
  layoutWidth: number,
  canvas: { width: number; height: number },
): eventWithTime[] {
  const scale = Math.min(1, canvas.width / layoutWidth);
  const height = Math.floor(canvas.height / scale);
  return events.map((event) =>
    event.type === EventType.Meta ? { ...event, data: { ...event.data, height } } : event,
  );
}
