import { describe, expect, it } from 'vitest';
import enData from 'cldr-subdivisions-full/subdivisions/en/en.json';
import daData from 'cldr-subdivisions-full/subdivisions/da/da.json';
import itData from 'cldr-subdivisions-full/subdivisions/it/it.json';
import noData from 'cldr-subdivisions-full/subdivisions/no/no.json';
import { SUPPORTED_LANGUAGES, type SupportedLanguages } from '@/constants/i18n';
import { REGION_NAME_OVERRIDES } from '@/utils/placeNameOverrides';
import { getSubdivisionName } from '@/utils/subdivisionCodes';

const cldrNames: Record<SupportedLanguages, Record<string, string>> = {
  en: enData.subdivisions.localeDisplayNames.subdivisions,
  da: daData.subdivisions.localeDisplayNames.subdivisions,
  it: itData.subdivisions.localeDisplayNames.subdivisions,
  nb: noData.subdivisions.localeDisplayNames.subdivisions,
};

const CORRECTED_NAMES = [
  ['IR-00', 'Markazi'],
  ['IR-01', 'Gilan'],
  ['IR-02', 'Mazandaran'],
  ['IR-03', 'East Azerbaijan'],
  ['IR-04', 'West Azerbaijan'],
  ['IR-05', 'Kermanshah'],
  ['IR-06', 'Khuzestan'],
  ['IR-07', 'Fars'],
  ['IR-08', 'Kerman'],
  ['IR-09', 'Razavi Khorasan'],
  ['IR-10', 'Isfahan'],
  ['IR-11', 'Sistan and Baluchestan'],
  ['IR-12', 'Kurdistan'],
  ['IR-13', 'Hamadan'],
  ['IR-14', 'Chaharmahal and Bakhtiari'],
  ['IR-15', 'Lorestan'],
  ['IR-16', 'Ilam'],
  ['IR-17', 'Kohgiluyeh and Boyer-Ahmad'],
  ['IR-18', 'Bushehr'],
  ['IR-19', 'Zanjan'],
  ['IR-20', 'Semnan'],
  ['IR-21', 'Yazd'],
  ['IR-22', 'Hormozgan'],
  ['IR-23', 'Tehran'],
  ['IR-24', 'Ardabil'],
  ['IR-25', 'Qom'],
  ['IR-26', 'Qazvin'],
  ['IR-27', 'Golestan'],
  ['IR-28', 'North Khorasan'],
  ['IR-29', 'South Khorasan'],
  ['IR-30', 'Alborz'],
  ['MA-01', 'Tangier-Tetouan-Al Hoceima'],
  ['MA-02', 'Oriental'],
  ['MA-03', 'Fès-Meknès'],
  ['MA-04', 'Rabat-Salé-Kénitra'],
  ['MA-05', 'Béni Mellal-Khénifra'],
  ['MA-06', 'Casablanca-Settat'],
  ['MA-07', 'Marrakesh-Safi'],
  ['MA-08', 'Drâa-Tafilalet'],
  ['MA-09', 'Souss-Massa'],
  ['MA-10', 'Guelmim-Oued Noun'],
  ['MA-11', 'Laâyoune-Sakia El Hamra'],
  ['MA-12', 'Dakhla-Oued Ed-Dahab'],
  ['MT-58', 'Tarxien'],
  ['MT-59', 'Ta’ Xbiex'],
  ['TW-CYI', 'Chiayi City'],
  ['TW-CYQ', 'Chiayi County'],
  ['TW-HSQ', 'Hsinchu City'],
  ['TW-HSZ', 'Hsinchu County'],
] as const;

function toIsoCode(cldrKey: string): string {
  return `${cldrKey.slice(0, 2)}-${cldrKey.slice(2)}`.toUpperCase();
}

describe('getSubdivisionName', () => {
  it('names a region from CLDR', () => {
    expect(getSubdivisionName('US-CA', 'en')).toBe('California');
    expect(getSubdivisionName('DK-84', 'en')).toBe('Capital Region');
  });

  it('uses the CLDR translation where one exists', () => {
    expect(getSubdivisionName('GB-SCT', 'it')).toBe('Scozia');
    expect(getSubdivisionName('GB-SCT', 'da')).toBe('Skotland');
  });

  it.each(CORRECTED_NAMES)('names %s %s, where CLDR names another region', (code, name) => {
    expect(getSubdivisionName(code, 'en')).toBe(name);
  });

  it.each(SUPPORTED_LANGUAGES)('shows every corrected name in %s', (locale) => {
    const wrong = CORRECTED_NAMES.filter(([code, name]) => getSubdivisionName(code, locale) !== name);

    expect(wrong).toEqual([]);
  });

  it('overrides exactly the corrected codes', () => {
    const overridden = Object.keys(REGION_NAME_OVERRIDES.en ?? {});

    expect([...overridden].sort()).toEqual(CORRECTED_NAMES.map(([code]) => code).sort());
    expect(Object.keys(REGION_NAME_OVERRIDES)).toEqual(['en']);
  });

  it('matches an override whatever the case of the code', () => {
    expect(getSubdivisionName('ir-23', 'en')).toBe('Tehran');
  });

  it.each(SUPPORTED_LANGUAGES)(
    'leaves every region outside the override list as CLDR names it in %s',
    (locale) => {
      const corrected = new Set<string>(CORRECTED_NAMES.map(([code]) => code));
      const codes = Object.keys(cldrNames.en).map(toIsoCode);

      const changed = codes
        .filter((code) => !corrected.has(code))
        .filter((code) => {
          const key = code.toLowerCase().replace('-', '');
          return getSubdivisionName(code, locale) !== (cldrNames[locale][key] ?? cldrNames.en[key]);
        });

      expect(codes.length).toBeGreaterThan(5000);
      expect(changed).toEqual([]);
    },
  );

  it('returns the code when nothing names it', () => {
    expect(getSubdivisionName('XX-99', 'en')).toBe('XX-99');
    expect(getSubdivisionName('XX-99', 'da')).toBe('XX-99');
  });

  it.each(['constructor', '__proto__', 'toString'])(
    'returns %s itself, not a property of the name table',
    (value) => {
      expect(getSubdivisionName(value, 'en')).toBe(value);
      expect(getSubdivisionName(value, 'da')).toBe(value);
    },
  );
});
