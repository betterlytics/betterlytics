import { afterEach, describe, expect, it, vi } from 'vitest';
import { INVALID_SPAN_CONTEXT, trace } from '@opentelemetry/api';
import { currentTraceId } from '@/observability/otel';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('currentTraceId', () => {
  it('reads the trace of the span running now', () => {
    const traceId = '0af7651916cd43dd8448eb211c80319c';
    vi.spyOn(trace, 'getActiveSpan').mockReturnValue(
      trace.wrapSpanContext({ traceId, spanId: 'b7ad6b7169203331', traceFlags: 1 }),
    );

    expect(currentTraceId()).toBe(traceId);
  });

  it('is null with no span running, or one without a valid trace', () => {
    expect(currentTraceId()).toBeNull();

    vi.spyOn(trace, 'getActiveSpan').mockReturnValue(trace.wrapSpanContext(INVALID_SPAN_CONTEXT));
    expect(currentTraceId()).toBeNull();
  });
});
