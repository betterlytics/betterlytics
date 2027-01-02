import { describe, expect, it } from 'vitest';
import { getDefaultActiveIndex, type ListRow } from './MultiSelect';

const option = (value: string): ListRow => ({
  type: 'option',
  key: `option:${value}`,
  option: { value, label: value },
});
const create = (value: string): ListRow => ({ type: 'create', key: 'create', value });

describe('getDefaultActiveIndex', () => {
  const rows = [option('AU'), option('RU'), create('Oman')];

  it('highlights the first row without a preferred value', () => {
    expect(getDefaultActiveIndex(rows, undefined, true)).toBe(0);
    expect(getDefaultActiveIndex(rows, undefined, false)).toBe(-1);
  });

  it('highlights the option or creatable row matching the preferred value', () => {
    expect(getDefaultActiveIndex(rows, 'RU', true)).toBe(1);
    expect(getDefaultActiveIndex(rows, 'Oman', true)).toBe(2);
  });

  it('highlights nothing when no row matches the preferred value', () => {
    expect(getDefaultActiveIndex([option('AU'), option('RU')], 'US', true)).toBe(-1);
  });

  it('highlights nothing for a null preferred value', () => {
    expect(getDefaultActiveIndex(rows, null, true)).toBe(-1);
  });

  it('skips a disabled option', () => {
    const disabled: ListRow = {
      type: 'option',
      key: 'option:RU',
      option: { value: 'RU', label: 'RU', disable: true },
    };
    expect(getDefaultActiveIndex([disabled, option('AU')], undefined, true)).toBe(1);
    expect(getDefaultActiveIndex([disabled, option('AU')], 'RU', true)).toBe(-1);
  });
});
