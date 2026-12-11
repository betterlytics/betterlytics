import { SupportedLanguages } from '@/constants/i18n';
import countries from 'i18n-iso-countries';
import en from 'i18n-iso-countries/langs/en.json';
import da from 'i18n-iso-countries/langs/da.json';
import it from 'i18n-iso-countries/langs/it.json';
import ja from 'i18n-iso-countries/langs/ja.json';
import nb from 'i18n-iso-countries/langs/nb.json';

countries.registerLocale(en);
countries.registerLocale(da);
countries.registerLocale(it);
countries.registerLocale(ja);
countries.registerLocale(nb);

/**
 * Converts an ISO 3166-1 alpha-2 country code to alpha-3
 * @param alpha2 The two-letter country code (e.g., 'DK')
 * @returns The three-letter country code (e.g., 'DNK') or undefined if not found
 */
export function alpha2ToAlpha3Code(alpha2: string): string | undefined {
  return countries.alpha2ToAlpha3(alpha2.toUpperCase());
}

/**
 * Converts an ISO 3166-1 alpha-3 country code to alpha-2
 * @param alpha3 The three-letter country code (e.g., 'DNK')
 * @returns The two-letter country code (e.g., 'DK') or undefined if not found
 */
export function alpha3ToAlpha2Code(alpha3: string): string | undefined {
  return countries.alpha3ToAlpha2(alpha3.toUpperCase());
}

/**
 * Converts an ISO 3166-1 alpha-2 country code to country name
 * @param alpha2 The two-letter country code (e.g., 'DK')
 * @param locale The locale for the country name (e.g., 'en', 'it', 'da')
 * @returns The country name (e.g., 'Denmark') or 'Unknown' if not found
 */
export function getCountryName(alpha2: string, locale: SupportedLanguages): string {
  return findCountryName(alpha2, locale) ?? 'Unknown';
}

/**
 * Like `getCountryName`, but returns undefined instead of 'Unknown' for values that are not a known alpha-2 code
 */
export function findCountryName(alpha2: string, locale: SupportedLanguages): string | undefined {
  // The library also names alpha-3 and numeric codes, such as 'GBR' and '826'
  if (!/^[a-z]{2}$/i.test(alpha2)) return undefined;
  return countries.getName(alpha2.toUpperCase(), locale) || undefined;
}

const SEARCH_LOCALE = 'en';

function normalizeCountryText(text: string): string {
  return text.trim().toLowerCase();
}

function getAllNames(locale: SupportedLanguages): Record<string, string[]> {
  return countries.getNames(locale, { select: 'all' });
}

const searchTermsByLocale = new Map<SupportedLanguages, Map<string, string[]>>();

/**
 * The lowercased texts a country filter value is searched by: the code, its names in the locale,
 * and its English names including aliases such as "UK" and "USA"
 */
export function getCountrySearchTerms(alpha2: string, locale: SupportedLanguages): string[] {
  let terms = searchTermsByLocale.get(locale);
  if (!terms) {
    terms = new Map();
    for (const names of [getAllNames(locale), getAllNames(SEARCH_LOCALE)]) {
      for (const [code, codeNames] of Object.entries(names)) {
        const existing = terms.get(code) ?? [code.toLowerCase()];
        terms.set(code, [...new Set([...existing, ...codeNames.map(normalizeCountryText)])]);
      }
    }
    searchTermsByLocale.set(locale, terms);
  }
  return terms.get(alpha2.toUpperCase()) ?? [normalizeCountryText(alpha2)];
}

const codesByTextByLocale = new Map<SupportedLanguages, Map<string, Set<string>>>();

/**
 * The alpha-2 codes of every country whose code, name (in the locale or English) or alias exactly equals the text.
 * Most texts match one country or none; a shared name such as "Congo" matches more.
 */
export function findCountryCodes(text: string, locale: SupportedLanguages): string[] {
  let codesByText = codesByTextByLocale.get(locale);
  if (!codesByText) {
    const index = new Map<string, Set<string>>();
    for (const code of Object.keys(countries.getAlpha2Codes())) {
      for (const term of getCountrySearchTerms(code, locale)) {
        index.set(term, (index.get(term) ?? new Set()).add(code));
      }
    }
    codesByText = index;
    codesByTextByLocale.set(locale, codesByText);
  }
  return [...(codesByText.get(normalizeCountryText(text)) ?? [])];
}

/**
 * Resolves text that exactly equals a country's code, name (in the locale or English) or alias to its alpha-2 code.
 * Text shared by more than one country, such as "Congo", resolves to undefined.
 */
export function resolveCountryCode(text: string, locale: SupportedLanguages): string | undefined {
  const codes = findCountryCodes(text, locale);
  return codes.length === 1 ? codes[0] : undefined;
}
