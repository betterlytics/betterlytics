import { describe, expect, it } from 'vitest';
import { formatMoney } from './formatters';

describe('formatMoney', () => {
  it.each([
    [29, 'USD', 'en', '$29'],
    [2.933, 'USD', 'en', '$2.93'],
    [12.5, 'EUR', 'en', '€12.50'],
    [99.999, 'USD', 'en', '$100'],
    [1937.54, 'EUR', 'da', '1.938 €'],
    [-173.8, 'USD', 'en', '-$174'],
    [19.99 + 9.99 - 19.99 - 9.99, 'USD', 'en', '$0'], // -1.8e-15
    [123_456, 'USD', 'en', '$123.5K'],
    [3000, 'JPY', 'en', '¥3,000'],
    [5217, 'CAD', 'en', 'CA$5,217'], // Not to be taken for US dollars
    [5217, 'DKK', 'en', 'DKK 5,217'],
  ] as const)('shows %d %s in %s as %s', (amount, currency, locale, expected) => {
    expect(formatMoney(amount, currency, locale).replace(/\s/g, ' ')).toBe(expected);
  });
});
