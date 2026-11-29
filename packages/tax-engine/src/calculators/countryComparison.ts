import { getConfig, getLatestAssessmentYear } from '../config';
import {
  AssessmentYearConfig,
  ComparisonCurrency,
  CountryTaxComparisonEntry,
  CountryTaxComparisonInput,
  CountryTaxComparisonResult,
  ExchangeRateTable,
  Regime,
  TaxCountry,
  UsState,
} from '../types';
import { compareRegimes } from './compare';
import { calculateInternationalTax } from './international';

/** Currency each supported country assesses tax in, in the order the countries are presented. */
export const COUNTRY_CURRENCIES: Record<TaxCountry, ComparisonCurrency> = {
  india: 'INR',
  ireland: 'EUR',
  netherlands: 'EUR',
  uk: 'GBP',
  us: 'USD',
  singapore: 'SGD',
};

export const COMPARISON_CURRENCIES: ComparisonCurrency[] = ['INR', 'EUR', 'GBP', 'USD', 'SGD'];

/**
 * Indicative euro reference rates used whenever live rates are not supplied: on the static
 * GitHub Pages build, and by the server's offline `static` exchange rate provider.
 */
export const INDICATIVE_EXCHANGE_RATES: ExchangeRateTable = {
  base: 'EUR',
  rates: { EUR: 1, INR: 95.5, GBP: 0.85, USD: 1.08, SGD: 1.45 },
  source: 'static',
};

/** Tax years of the rates in each non-Indian calculator; keep in step with those calculators. */
const TAX_YEARS: Record<Exclude<TaxCountry, 'india'>, string> = {
  ireland: '2025',
  netherlands: '2025',
  uk: '2025/26',
  us: '2025',
  singapore: 'YA 2025',
};

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/** Units of `currency` per one unit of the table's base currency. */
function rateFor(table: ExchangeRateTable, currency: string): number {
  const rate = currency === table.base ? 1 : table.rates[currency];
  if (typeof rate !== 'number' || !Number.isFinite(rate) || rate <= 0) {
    throw new Error(`No exchange rate available for ${currency}.`);
  }
  return rate;
}

interface LocalEstimate {
  totalTax: number;
  taxYear: string;
  regime?: Regime;
  state?: UsState;
}

function estimateLocalTax(
  country: TaxCountry,
  annualIncome: number,
  usState: UsState | undefined,
  indiaConfig: AssessmentYearConfig,
): LocalEstimate {
  if (country === 'india') {
    const comparison = compareRegimes(
      {
        assessmentYear: indiaConfig.assessmentYear,
        ageCategory: 'below60',
        salary: {
          basic: annualIncome,
          hraReceived: 0,
          rentPaid: 0,
          cityType: 'metro',
          lta: 0,
          specialAllowance: 0,
        },
      },
      indiaConfig,
    );
    const regime = comparison.recommendedRegime;
    return {
      totalTax: comparison[regime].totalTaxLiability,
      taxYear: indiaConfig.label,
      regime,
    };
  }
  if (country === 'us') {
    const result = calculateInternationalTax({ country, annualIncome, state: usState });
    return {
      totalTax: result.totalTaxLiability,
      taxYear: TAX_YEARS.us,
      ...(usState ? { state: usState } : {}),
    };
  }
  const result = calculateInternationalTax({ country, annualIncome });
  return { totalTax: result.totalTaxLiability, taxYear: TAX_YEARS[country] };
}

/**
 * Converts one gross salary into each country's currency, estimates the tax a single resident
 * employee below 55 would pay on it there, and converts the tax and take-home pay back.
 *
 * Only the automatic allowances, credits and social contributions of each calculator apply: the
 * cheaper Indian regime with the salaried standard deduction, Irish single-person credits with
 * USC and PRSI, the Dutch general and labour tax credits, the UK personal allowance with Class 1
 * National Insurance, US federal tax for a single filer with payroll taxes (plus state tax when
 * `usState` is given), and Singapore earned income relief with the tax rebate. An optional
 * `indiaConfigOverride` (e.g. an admin-configured override) replaces the latest built-in Indian
 * configuration.
 *
 * @throws {Error} when an exchange rate is missing for the comparison currency or a country.
 */
export function compareCountryTaxes(
  input: CountryTaxComparisonInput,
  indiaConfigOverride?: AssessmentYearConfig,
): CountryTaxComparisonResult {
  const annualIncome = Number.isFinite(input.annualIncome) ? Math.max(0, input.annualIncome) : 0;
  const exchangeRates = input.exchangeRates ?? INDICATIVE_EXCHANGE_RATES;
  const indiaConfig = indiaConfigOverride ?? getConfig(getLatestAssessmentYear());
  const countries = [
    ...new Set(input.countries ?? (Object.keys(COUNTRY_CURRENCIES) as TaxCountry[])),
  ];
  const comparisonRate = rateFor(exchangeRates, input.currency);

  const entries = countries.map((country): CountryTaxComparisonEntry => {
    const localCurrency = COUNTRY_CURRENCIES[country];
    if (!localCurrency) {
      throw new Error(`Unsupported country for the tax comparison: ${String(country)}`);
    }
    const exchangeRate = rateFor(exchangeRates, localCurrency) / comparisonRate;
    const localGrossIncome = round2(annualIncome * exchangeRate);
    const { totalTax: localTotalTax, ...details } = estimateLocalTax(
      country,
      localGrossIncome,
      input.usState,
      indiaConfig,
    );
    const totalTax = round2(localTotalTax / exchangeRate);
    return {
      country,
      localCurrency,
      exchangeRate,
      localGrossIncome,
      localTotalTax,
      localNetIncome: round2(localGrossIncome - localTotalTax),
      totalTax,
      netIncome: round2(annualIncome - totalTax),
      effectiveTaxRate: localGrossIncome > 0 ? (localTotalTax / localGrossIncome) * 100 : 0,
      ...details,
    };
  });

  entries.sort((a, b) => b.netIncome - a.netIncome);

  return { annualIncome, currency: input.currency, exchangeRates, entries };
}
