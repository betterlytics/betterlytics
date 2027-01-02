import { describe, it, expect } from 'vitest';
import { StatusPageUpdateSchema } from '@/entities/analytics/statusPage/statusPage.entities';

describe('status page updates', () => {
  it('leaves the settings out of a partial update that omits them', () => {
    expect(StatusPageUpdateSchema.parse({ id: 'sp1', name: 'Renamed' })).toEqual({ id: 'sp1', name: 'Renamed' });
  });

  it('still validates a setting the update includes', () => {
    expect(StatusPageUpdateSchema.safeParse({ id: 'sp1', visibility: 'secret' }).success).toBe(false);
  });
});
