import type { SupportedLanguages } from '@/constants/i18n';

type PlaceNames = Readonly<Record<string, string>>;
type PlaceNameOverrides = Readonly<Partial<Record<SupportedLanguages, PlaceNames>>>;

/* Codes CLDR names after another region than the one MaxMind reports under them. */
export const REGION_NAME_OVERRIDES: PlaceNameOverrides = {
  en: {
    'IR-00': 'Markazi',
    'IR-01': 'Gilan',
    'IR-02': 'Mazandaran',
    'IR-03': 'East Azerbaijan',
    'IR-04': 'West Azerbaijan',
    'IR-05': 'Kermanshah',
    'IR-06': 'Khuzestan',
    'IR-07': 'Fars',
    'IR-08': 'Kerman',
    'IR-09': 'Razavi Khorasan',
    'IR-10': 'Isfahan',
    'IR-11': 'Sistan and Baluchestan',
    'IR-12': 'Kurdistan',
    'IR-13': 'Hamadan',
    'IR-14': 'Chaharmahal and Bakhtiari',
    'IR-15': 'Lorestan',
    'IR-16': 'Ilam',
    'IR-17': 'Kohgiluyeh and Boyer-Ahmad',
    'IR-18': 'Bushehr',
    'IR-19': 'Zanjan',
    'IR-20': 'Semnan',
    'IR-21': 'Yazd',
    'IR-22': 'Hormozgan',
    'IR-23': 'Tehran',
    'IR-24': 'Ardabil',
    'IR-25': 'Qom',
    'IR-26': 'Qazvin',
    'IR-27': 'Golestan',
    'IR-28': 'North Khorasan',
    'IR-29': 'South Khorasan',
    'IR-30': 'Alborz',
    'MA-01': 'Tangier-Tetouan-Al Hoceima',
    'MA-02': 'Oriental',
    'MA-03': 'Fès-Meknès',
    'MA-04': 'Rabat-Salé-Kénitra',
    'MA-05': 'Béni Mellal-Khénifra',
    'MA-06': 'Casablanca-Settat',
    'MA-07': 'Marrakesh-Safi',
    'MA-08': 'Drâa-Tafilalet',
    'MA-09': 'Souss-Massa',
    'MA-10': 'Guelmim-Oued Noun',
    'MA-11': 'Laâyoune-Sakia El Hamra',
    'MA-12': 'Dakhla-Oued Ed-Dahab',
    'MT-58': 'Tarxien',
    'MT-59': 'Ta’ Xbiex',
    'TW-CYI': 'Chiayi City',
    'TW-CYQ': 'Chiayi County',
    'TW-HSQ': 'Hsinchu City',
    'TW-HSZ': 'Hsinchu County',
  },
};

function ownName(names: PlaceNames | undefined, key: string): string | undefined {
  return names && Object.hasOwn(names, key) ? names[key] : undefined;
}

/* Picks a place name: the override for the locale, then the library name for the locale, then the English override, then the English library name. */
export function resolvePlaceName(
  overrides: PlaceNameOverrides,
  key: string,
  locale: SupportedLanguages,
  lookup: (locale: SupportedLanguages) => string | undefined,
): string | undefined {
  return ownName(overrides[locale], key) ?? lookup(locale) ?? ownName(overrides.en, key) ?? lookup('en');
}
