import { describe, expect, it } from 'vitest';
import type { SupportedLanguages } from '@/constants/i18n';
import { REGION_NAME_OVERRIDES, resolvePlaceName } from '@/utils/placeNameOverrides';

describe('resolvePlaceName', () => {
  const overrides = {
    en: { both: 'English override', englishOnly: 'English override', translated: 'English override' },
    da: { both: 'Danish override' },
  };
  const library: Partial<Record<SupportedLanguages, Record<string, string>>> = {
    en: {
      both: 'English library',
      englishOnly: 'English library',
      translated: 'English library',
      plain: 'English library',
    },
    da: { both: 'Danish library', translated: 'Danish library' },
  };
  const resolve = (key: string, locale: SupportedLanguages) =>
    resolvePlaceName(overrides, key, locale, (lookupLocale) => library[lookupLocale]?.[key]);

  it('prefers the override for the locale', () => {
    expect(resolve('both', 'da')).toBe('Danish override');
    expect(resolve('both', 'en')).toBe('English override');
  });

  it('prefers the library name for the locale over the English override', () => {
    expect(resolve('translated', 'da')).toBe('Danish library');
  });

  it('prefers the English override over the English library name', () => {
    expect(resolve('englishOnly', 'da')).toBe('English override');
    expect(resolve('englishOnly', 'it')).toBe('English override');
  });

  it('falls back to the English library name', () => {
    expect(resolve('plain', 'nb')).toBe('English library');
  });

  it('returns undefined when nothing names the key', () => {
    expect(resolve('missing', 'en')).toBeUndefined();
  });

  it.each(['constructor', '__proto__', 'toString'])(
    'treats %s as a plain key, not a property of the tables',
    (key) => {
      expect(resolvePlaceName(overrides, key, 'en', () => undefined)).toBeUndefined();
    },
  );
});

describe('REGION_NAME_OVERRIDES', () => {
  it('is keyed by upper-case ISO 3166-2 codes', () => {
    const codes = Object.values(REGION_NAME_OVERRIDES).flatMap((names) => Object.keys(names));

    expect(codes.length).toBeGreaterThan(0);
    expect(codes.filter((code) => !/^[A-Z]{2}-[A-Z0-9]{1,3}$/.test(code))).toEqual([]);
  });

  it('holds no empty names', () => {
    const names = Object.values(REGION_NAME_OVERRIDES).flatMap((byCode) => Object.values(byCode));

    expect(names.filter((name) => name.trim() === '')).toEqual([]);
  });
});
