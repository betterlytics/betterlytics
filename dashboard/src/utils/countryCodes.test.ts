import { describe, expect, it } from 'vitest';
import {
  findCountryCodes,
  findCountryName,
  getCountryName,
  getCountrySearchTerms,
  resolveCountryCode,
} from './countryCodes';

describe('findCountryName', () => {
  it('returns the localized name of a known code', () => {
    expect(findCountryName('DK', 'en')).toBe('Denmark');
    expect(findCountryName('dk', 'da')).toBe('Danmark');
  });

  it('returns undefined where getCountryName returns Unknown', () => {
    expect(findCountryName('Localhost', 'en')).toBeUndefined();
    expect(getCountryName('Localhost', 'en')).toBe('Unknown');
    expect(findCountryName('', 'en')).toBeUndefined();
    expect(getCountryName('', 'en')).toBe('Unknown');
  });

  it.each(['GBR', 'gbr', 'DNK', '826', '208', 'XX'])(
    'returns no name for %s, which is not a known alpha-2 code',
    (value) => {
      expect(findCountryName(value, 'en')).toBeUndefined();
      expect(getCountryName(value, 'en')).toBe('Unknown');
    },
  );

  it('does not resolve an alpha-3 code', () => {
    expect(resolveCountryCode('GBR', 'en')).toBeUndefined();
  });
});

describe('getCountrySearchTerms', () => {
  it('includes the code, the locale name and the English names and aliases', () => {
    const terms = getCountrySearchTerms('GB', 'da');
    expect(terms).toEqual(
      expect.arrayContaining(['gb', 'storbritannien', 'united kingdom', 'uk', 'great britain']),
    );
  });

  it('includes the US aliases in every locale', () => {
    for (const locale of ['en', 'da', 'it', 'nb'] as const) {
      expect(getCountrySearchTerms('US', locale)).toEqual(expect.arrayContaining(['us', 'usa', 'united states']));
    }
  });

  it('falls back to the raw value for unknown values', () => {
    expect(getCountrySearchTerms('Localhost', 'en')).toEqual(['localhost']);
  });
});

describe('findCountryCodes', () => {
  it('returns the one country an exact text matches', () => {
    expect(findCountryCodes('Danmark', 'da')).toEqual(['DK']);
  });

  it('returns every country a shared name matches', () => {
    expect(findCountryCodes('Congo', 'en').sort()).toEqual(['CD', 'CG']);
    expect(findCountryCodes('congo', 'da').sort()).toEqual(['CD', 'CG']);
  });

  it('returns nothing for text that is not an exact match', () => {
    expect(findCountryCodes('denm', 'en')).toEqual([]);
  });
});

describe('resolveCountryCode', () => {
  it.each([
    ['dk', 'en', 'DK'],
    ['Denmark', 'en', 'DK'],
    ['  denmark ', 'da', 'DK'],
    ['Danmark', 'da', 'DK'],
    ['oman', 'en', 'OM'],
    ['at', 'en', 'AT'],
    ['uk', 'it', 'GB'],
    ['usa', 'nb', 'US'],
    ['Great Britain', 'en', 'GB'],
    ['Czechia', 'da', 'CZ'],
    ['Regno Unito', 'it', 'GB'],
  ] as const)('resolves %s in %s to %s', (text, locale, code) => {
    expect(resolveCountryCode(text, locale)).toBe(code);
  });

  it('does not resolve names from another non-English locale', () => {
    expect(resolveCountryCode('Danmark', 'it')).toBeUndefined();
  });

  it('does not resolve partial or unknown text', () => {
    expect(resolveCountryCode('denm', 'en')).toBeUndefined();
    expect(resolveCountryCode('Localhost', 'en')).toBeUndefined();
    expect(resolveCountryCode('', 'en')).toBeUndefined();
  });

  it('does not resolve text shared by two countries', () => {
    expect(resolveCountryCode('Congo', 'en')).toBeUndefined();
  });
});
