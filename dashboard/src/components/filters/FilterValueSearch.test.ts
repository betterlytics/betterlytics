import { describe, expect, it } from 'vitest';
import { getPreferredCountryValue } from './FilterValueSearch';

describe('getPreferredCountryValue', () => {
  it('leaves the first row for text that names no country exactly', () => {
    expect(getPreferredCountryValue('denm', 'en', ['DK'])).toBeUndefined();
    expect(getPreferredCountryValue('GBR', 'en', ['GB'])).toBeUndefined();
  });

  it("picks a typed country's listed row", () => {
    expect(getPreferredCountryValue('oman', 'en', ['OM'])).toBe('OM');
    expect(getPreferredCountryValue('at', 'en', ['AU', 'AT'])).toBe('AT');
    expect(getPreferredCountryValue('Danmark', 'da', ['DE', 'DK'])).toBe('DK');
  });

  it('picks the typed text for a country that is not listed', () => {
    expect(getPreferredCountryValue('Oman', 'en', ['DK'])).toBe('Oman');
  });

  it('picks the typed text for an applied country, which has no row', () => {
    // "US" applied leaves only rows such as Australia and Russia, which contain "us"
    expect(getPreferredCountryValue('US', 'en', ['AU', 'RU'])).toBe('US');
  });

  it('picks the first listed country for a shared name', () => {
    expect(getPreferredCountryValue('Congo', 'en', ['CG', 'CD'])).toBe('CG');
    expect(getPreferredCountryValue('congo', 'da', ['CD', 'CG'])).toBe('CD');
    expect(getPreferredCountryValue('Congo', 'en', ['CD'])).toBe('CD');
  });

  it('picks no row for a shared name when neither country is listed', () => {
    expect(getPreferredCountryValue('Congo', 'en', [])).toBeNull();
  });
});
