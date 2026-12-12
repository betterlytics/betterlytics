import { describe, expect, it } from 'vitest';
import { colorizeAlpha, heatAlpha, heatRadius } from './heatCanvas';

describe('heatRadius', () => {
  it('draws a click on the page itself as a round spot', () => {
    expect(heatRadius({ x: 10, y: 10, count: 1 })).toEqual({ x: 18, y: 18 });
  });

  it('keeps the spot round on an element whose steps are smaller than it', () => {
    expect(heatRadius({ x: 10, y: 10, count: 1, cellWidth: 6, cellHeight: 2 })).toEqual({ x: 18, y: 18 });
  });

  it('stretches the spot over a step that is wider or taller than it', () => {
    expect(heatRadius({ x: 10, y: 10, count: 1, cellWidth: 55, cellHeight: 2.4 })).toEqual({ x: 55, y: 18 });
    expect(heatRadius({ x: 10, y: 10, count: 1, cellWidth: 4, cellHeight: 40 })).toEqual({ x: 18, y: 40 });
  });
});

describe('heatAlpha', () => {
  it('is full strength for the busiest point', () => {
    expect(heatAlpha(50, 50)).toBe(1);
  });

  it('keeps a single click visible next to a busy point', () => {
    const alpha = heatAlpha(1, 10000);
    expect(alpha).toBeGreaterThan(0.05);
    expect(alpha).toBeLessThan(0.2);
  });

  it('grows with the count', () => {
    expect(heatAlpha(10, 100)).toBeLessThan(heatAlpha(50, 100));
  });

  it('is zero without clicks', () => {
    expect(heatAlpha(0, 10)).toBe(0);
    expect(heatAlpha(3, 0)).toBe(0);
  });
});

describe('colorizeAlpha', () => {
  it('maps each pixel alpha to its palette color and leaves empty pixels alone', () => {
    const palette = new Uint8ClampedArray(256 * 4);
    for (let i = 0; i < 256; i++) palette.set([i, 255 - i, 7, 255], i * 4);

    const pixels = new Uint8ClampedArray([0, 0, 0, 0, 0, 0, 0, 200, 0, 0, 0, 255]);
    colorizeAlpha(pixels, palette);

    expect(Array.from(pixels)).toEqual([0, 0, 0, 0, 200, 55, 7, 200, 255, 0, 7, 255]);
  });
});
