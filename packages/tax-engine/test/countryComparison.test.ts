import { describe, expect, it } from 'vitest';
import { getConfig } from '../src/config';
import {
  compareCountryTaxes,
  INDICATIVE_EXCHANGE_RATES,
} from '../src/calculators/countryComparison';

describe('compareCountryTaxes', () => {
  it("reports a salary in a country's own currency without conversion", () => {
    const [us] = compareCountryTaxes({
      annualIncome: 100000,
      currency: 'USD',
      countries: ['us'],
    }).entries;
    expect(us.exchangeRate).toBe(1);
    expect(us.localGrossIncome).toBe(100000);
    // Federal income tax of 13,449 plus Social Security and Medicare tax of 7,650.
    expect(us.totalTax).toBe(21099);
    expect(us.netIncome).toBe(78901);
    expect(us.effectiveTaxRate).toBeCloseTo(21.099, 6);
    expect(us.state).toBeUndefined();
  });

  it('converts the salary into each local currency and the tax back', () => {
    const exchangeRates = { base: 'EUR', rates: { USD: 2, GBP: 1 } };
    const result = compareCountryTaxes({
      annualIncome: 120000,
      currency: 'USD',
      countries: ['ireland', 'uk'],
      exchangeRates,
    });
    expect(result.exchangeRates).toBe(exchangeRates);

    const uk = result.entries.find((entry) => entry.country === 'uk')!;
    expect(uk.localCurrency).toBe('GBP');
    expect(uk.exchangeRate).toBe(0.5);
    expect(uk.localGrossIncome).toBe(60000);
    // Income tax of 11,432 plus Class 1 National Insurance of 3,210.60.
    expect(uk.localTotalTax).toBe(14642.6);
    expect(uk.localNetIncome).toBe(45357.4);
    expect(uk.totalTax).toBe(29285.2);
    expect(uk.netIncome).toBe(90714.8);

    // The base currency needs no entry of its own in the rate table.
    const ireland = result.entries.find((entry) => entry.country === 'ireland')!;
    expect(ireland.exchangeRate).toBe(0.5);
    expect(ireland.localGrossIncome).toBe(60000);
    expect(ireland.localTotalTax).toBe(15006);
    expect(ireland.totalTax).toBe(30012);
  });

  it('compares every supported country by default, from the highest take-home pay', () => {
    const result = compareCountryTaxes({ annualIncome: 100000, currency: 'USD' });
    expect(result.exchangeRates).toBe(INDICATIVE_EXCHANGE_RATES);
    expect(result.entries.map((entry) => entry.country).sort()).toEqual([
      'india',
      'ireland',
      'netherlands',
      'singapore',
      'uk',
      'us',
    ]);
    const netIncomes = result.entries.map((entry) => entry.netIncome);
    expect(netIncomes).toEqual([...netIncomes].sort((a, b) => b - a));
  });

  it('uses the cheaper Indian regime of the latest or overridden year', () => {
    const input = {
      annualIncome: 1500000,
      currency: 'INR' as const,
      countries: ['india' as const],
    };
    const [latest] = compareCountryTaxes(input).entries;
    expect(latest.taxYear).toBe('FY 2025-26 (AY 2026-27)');
    expect(latest.regime).toBe('new');
    // 20,000 + 40,000 + 33,750 on 14,25,000 after the standard deduction, plus 4% cess.
    expect(latest.totalTax).toBe(97500);

    const [overridden] = compareCountryTaxes(input, getConfig('FY2021-22')).entries;
    expect(overridden.taxYear).toBe('FY 2021-22 (AY 2022-23)');
    expect(overridden.regime).toBe('new');
    expect(overridden.totalTax).toBe(195000);
  });

  it('adds the chosen US state income tax', () => {
    const [us] = compareCountryTaxes({
      annualIncome: 100000,
      currency: 'USD',
      countries: ['us'],
      usState: 'CA',
    }).entries;
    expect(us.state).toBe('CA');
    expect(us.totalTax).toBe(26410.7);
  });

  it('only needs exchange rates for the requested countries', () => {
    const exchangeRates = { base: 'EUR', rates: { USD: 1.1 } };
    const result = compareCountryTaxes({
      annualIncome: 1000,
      currency: 'USD',
      countries: ['us', 'us'],
      exchangeRates,
    });
    expect(result.entries).toHaveLength(1);
    expect(() =>
      compareCountryTaxes({ annualIncome: 1000, currency: 'USD', exchangeRates }),
    ).toThrow('No exchange rate available for INR.');
  });

  it('treats a missing or negative income as zero', () => {
    for (const annualIncome of [0, -5000, Number.NaN]) {
      const result = compareCountryTaxes({ annualIncome, currency: 'EUR' });
      expect(result.annualIncome).toBe(0);
      for (const entry of result.entries) {
        expect(entry.totalTax).toBe(0);
        expect(entry.netIncome).toBe(0);
        expect(entry.effectiveTaxRate).toBe(0);
      }
    }
  });
});
