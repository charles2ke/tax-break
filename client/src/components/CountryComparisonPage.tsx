import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  ComparisonCurrency,
  CountryTaxComparisonEntry,
  CountryTaxComparisonResult,
  ExchangeRateTable,
  TaxCountry,
  UsState,
} from '@tax-break/tax-engine';
import { COMPARISON_CURRENCIES, listUsStates } from '@tax-break/tax-engine';
import { ApiError, compareCountryTaxes } from '../api';
import { COUNTRY_OPTIONS, getCountryOption } from '../countries';
import { NumberField } from './NumberField';

const US_STATES = listUsStates();

const CURRENCY_NAMES: Record<ComparisonCurrency, string> = {
  INR: 'Indian rupee',
  EUR: 'Euro',
  GBP: 'British pound',
  USD: 'US dollar',
  SGD: 'Singapore dollar',
};

const SALARY_EXAMPLES: Record<ComparisonCurrency, string> = {
  INR: '18,00,000',
  EUR: '60,000',
  GBP: '50,000',
  USD: '85,000',
  SGD: '90,000',
};

const SELECT_CLASS_NAME =
  'mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500';

function locale(currency: string): string {
  return currency === 'INR' ? 'en-IN' : 'en-US';
}

function formatMoney(amount: number, currency: string): string {
  return new Intl.NumberFormat(locale(currency), {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
}

function formatCompact(amount: number, currency: string): string {
  return new Intl.NumberFormat(locale(currency), {
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(amount);
}

function describeEntry(entry: CountryTaxComparisonEntry): string {
  const parts = [`${entry.taxYear} rates`];
  if (entry.regime) parts.push(`${entry.regime} regime`);
  if (entry.country === 'us') {
    const state = US_STATES.find((option) => option.code === entry.state);
    parts.push(state ? `${state.name} state tax included` : 'federal taxes only');
  }
  return parts.join(' · ');
}

function describeRates(rates: ExchangeRateTable): string {
  if ((rates.source === 'ecb' || rates.source === 'cache') && rates.date) {
    return `European Central Bank reference rates for ${rates.date}.`;
  }
  return 'Indicative built-in rates, not live market rates, so treat the conversions as approximate.';
}

function errorMessageFor(err: unknown): string {
  return err instanceof ApiError ? err.message : 'Something went wrong. Please try again.';
}

interface Props {
  /** Salary to compare straight away, e.g. when arriving from a tax estimate. */
  initialIncome?: number;
  initialCurrency?: ComparisonCurrency;
  initialUsState?: UsState;
  /** Opens the detailed calculator for a country with the converted salary filled in. */
  onSelectCountry: (country: TaxCountry, annualIncome: number, usState?: UsState) => void;
}

export function CountryComparisonPage({
  initialIncome = 0,
  initialCurrency = 'USD',
  initialUsState,
  onSelectCountry,
}: Props) {
  const [annualIncome, setAnnualIncome] = useState(initialIncome);
  const [currency, setCurrency] = useState<ComparisonCurrency>(initialCurrency);
  const [usState, setUsState] = useState<UsState | ''>(initialUsState ?? '');
  const [result, setResult] = useState<CountryTaxComparisonResult | undefined>();
  const [isComparing, setIsComparing] = useState(initialIncome > 0);
  const [errorMessage, setErrorMessage] = useState<string | undefined>();

  // Compare a salary handed over from a tax estimate without waiting for a click.
  useEffect(() => {
    if (initialIncome <= 0) return;
    let cancelled = false;
    compareCountryTaxes({
      annualIncome: initialIncome,
      currency: initialCurrency,
      ...(initialUsState ? { usState: initialUsState } : {}),
    })
      .then((response) => {
        if (!cancelled) setResult(response);
      })
      .catch((err: unknown) => {
        if (!cancelled) setErrorMessage(errorMessageFor(err));
      })
      .finally(() => {
        if (!cancelled) setIsComparing(false);
      });
    return () => {
      cancelled = true;
    };
  }, [initialIncome, initialCurrency, initialUsState]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (annualIncome <= 0) {
      setResult(undefined);
      setErrorMessage('Enter a gross annual salary above zero to compare countries.');
      return;
    }
    setIsComparing(true);
    setErrorMessage(undefined);
    try {
      setResult(
        await compareCountryTaxes({ annualIncome, currency, ...(usState ? { usState } : {}) }),
      );
    } catch (err) {
      setResult(undefined);
      setErrorMessage(errorMessageFor(err));
    } finally {
      setIsComparing(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <h1 className="text-3xl font-bold tracking-tight text-slate-900">Compare countries</h1>
      <p className="mt-2 text-slate-600">
        See how much of the same gross salary you would keep in each country Tax Break covers. The
        salary is converted into each local currency, taxed there, and converted back.
      </p>

      <form
        onSubmit={handleSubmit}
        className="mt-6 grid gap-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:grid-cols-3"
      >
        <NumberField
          label="Gross annual salary"
          value={annualIncome}
          onChange={setAnnualIncome}
          example={SALARY_EXAMPLES[currency]}
        />
        <label className="block">
          <span className="text-sm font-medium text-slate-700">Currency</span>
          <span className="mt-0.5 block text-xs font-normal text-slate-400">
            Example: US dollar
          </span>
          <select
            className={SELECT_CLASS_NAME}
            value={currency}
            onChange={(e) => setCurrency(e.target.value as ComparisonCurrency)}
          >
            {COMPARISON_CURRENCIES.map((code) => (
              <option key={code} value={code}>
                {code} – {CURRENCY_NAMES[code]}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="text-sm font-medium text-slate-700">US state income tax</span>
          <span className="mt-0.5 block text-xs font-normal text-slate-400">
            Example: California
          </span>
          <select
            className={SELECT_CLASS_NAME}
            value={usState}
            onChange={(e) => setUsState(e.target.value as UsState | '')}
          >
            <option value="">None (federal taxes only)</option>
            {US_STATES.map((state) => (
              <option key={state.code} value={state.code}>
                {state.name}
              </option>
            ))}
          </select>
        </label>
        <div className="flex flex-wrap items-center gap-4 sm:col-span-3">
          <button
            type="submit"
            disabled={isComparing}
            className="rounded-md bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isComparing ? 'Comparing…' : 'Compare countries'}
          </button>
          {errorMessage && (
            <p role="alert" className="text-sm text-red-600">
              {errorMessage}
            </p>
          )}
        </div>
      </form>

      {result && result.entries.length > 0 && (
        <ComparisonResults result={result} onSelectCountry={onSelectCountry} />
      )}

      <p className="mt-10 text-xs text-slate-400">
        This comparison is for informational and estimation purposes only. It is not a substitute
        for professional tax advice, and your tax is always payable in the local currency.
      </p>
    </div>
  );
}

function ComparisonResults({
  result,
  onSelectCountry,
}: {
  result: CountryTaxComparisonResult;
  onSelectCountry: Props['onSelectCountry'];
}) {
  const { currency, entries, exchangeRates } = result;
  const best = entries[0];
  const leaders = entries.filter((entry) => entry.netIncome === best.netIncome);
  const conversions = [
    ...new Map(entries.map((entry) => [entry.localCurrency, entry.exchangeRate])),
  ].filter(([code]) => code !== currency);
  const chartData = entries.map((entry) => ({
    name: getCountryOption(entry.country).label,
    'Take-home pay': Math.round(entry.netIncome),
    'Total tax': Math.round(entry.totalTax),
  }));

  return (
    <section className="mt-8" aria-label="Comparison results">
      <div className="rounded-lg bg-emerald-50 p-4 text-center">
        <p className="text-sm font-medium text-emerald-800">
          {leaders.length > 1 ? 'Joint highest take-home pay' : 'Highest take-home pay'}
        </p>
        <p className="text-2xl font-bold text-emerald-900">
          {leaders
            .map((entry) => {
              const option = getCountryOption(entry.country);
              return `${option.flag} ${option.label}`;
            })
            .join(', ')}
        </p>
        <p className="text-sm text-emerald-700">
          You would keep {formatMoney(best.netIncome, currency)} of{' '}
          {formatMoney(result.annualIncome, currency)} after an estimated{' '}
          {formatMoney(best.totalTax, currency)} in tax ({best.effectiveTaxRate.toFixed(1)}%
          effective rate).
        </p>
      </div>

      {/* relative: keeps the absolutely positioned sr-only labels inside the scroll area on narrow screens. */}
      <div className="relative mt-8 overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <caption className="sr-only">
            Estimated tax on {formatMoney(result.annualIncome, currency)} by country, highest
            take-home pay first
          </caption>
          <thead className="bg-slate-50">
            <tr>
              <th scope="col" className="px-4 py-3 text-left font-semibold text-slate-700">
                #
              </th>
              <th scope="col" className="px-4 py-3 text-left font-semibold text-slate-700">
                Country
              </th>
              <th scope="col" className="px-4 py-3 text-right font-semibold text-slate-700">
                Total tax
              </th>
              <th scope="col" className="px-4 py-3 text-right font-semibold text-slate-700">
                Effective rate
              </th>
              <th scope="col" className="px-4 py-3 text-right font-semibold text-slate-700">
                Take-home pay
              </th>
              <th scope="col" className="px-4 py-3 text-right font-semibold text-slate-700">
                In local currency
              </th>
              <th scope="col" className="px-4 py-3">
                <span className="sr-only">Detailed estimate</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {entries.map((entry, index) => {
              const option = getCountryOption(entry.country);
              return (
                <tr key={entry.country}>
                  <td className="px-4 py-3 text-slate-500">{index + 1}</td>
                  <td className="px-4 py-3">
                    <span className="whitespace-nowrap font-medium text-slate-900">
                      <span aria-hidden="true">{option.flag}</span> {option.label}
                    </span>
                    <span className="block text-xs text-slate-500">{describeEntry(entry)}</span>
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-slate-900">
                    {formatMoney(entry.totalTax, currency)}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-slate-700">
                    {entry.effectiveTaxRate.toFixed(1)}%
                  </td>
                  <td className="px-4 py-3 text-right font-semibold tabular-nums text-emerald-700">
                    {formatMoney(entry.netIncome, currency)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right text-xs tabular-nums text-slate-500">
                    {entry.localCurrency === currency ? (
                      'Same currency'
                    ) : (
                      <>
                        Gross {formatMoney(entry.localGrossIncome, entry.localCurrency)}
                        <br />
                        Tax {formatMoney(entry.localTotalTax, entry.localCurrency)}
                      </>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() =>
                        // Whole units, as shown in the table: the form's number fields reject decimals.
                        onSelectCountry(
                          entry.country,
                          Math.round(entry.localGrossIncome),
                          entry.state,
                        )
                      }
                      className="whitespace-nowrap text-sm font-medium text-indigo-600 hover:underline"
                    >
                      Detailed estimate<span className="sr-only"> for {option.label}</span> →
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="mt-10">
        <h2 className="text-lg font-semibold text-slate-900">Where the salary goes</h2>
        <div className="mt-2 h-80 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} layout="vertical" margin={{ left: 8, right: 24 }}>
              <CartesianGrid strokeDasharray="3 3" horizontal={false} />
              <XAxis
                type="number"
                tickFormatter={(value) => formatCompact(Number(value), currency)}
              />
              <YAxis type="category" dataKey="name" width={120} />
              <Tooltip formatter={(value) => formatMoney(Number(value ?? 0), currency)} />
              <Legend />
              <Bar dataKey="Take-home pay" stackId="salary" fill="#10b981" />
              <Bar dataKey="Total tax" stackId="salary" fill="#4f46e5" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="mt-10 grid items-start gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-5 text-sm shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">Exchange rates</h2>
          <p className="mt-1 text-slate-600">{describeRates(exchangeRates)}</p>
          {conversions.length > 0 && (
            <ul className="mt-3 space-y-1 tabular-nums text-slate-700">
              {conversions.map(([code, rate]) => (
                <li key={code}>
                  1 {currency} ={' '}
                  {new Intl.NumberFormat('en-US', { maximumSignificantDigits: 4 }).format(rate)}{' '}
                  {code}
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="rounded-xl border border-slate-200 bg-white p-5 text-sm shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">What each estimate assumes</h2>
          <p className="mt-1 text-slate-600">
            The salary is the only income of a single employee who is tax resident in that country
            and claims no optional deductions. Use a detailed estimate for your own situation.
          </p>
          <ul className="mt-3 space-y-2 text-slate-700">
            {COUNTRY_OPTIONS.map((option) => (
              <li key={option.value}>
                <span className="font-medium text-slate-900">
                  <span aria-hidden="true">{option.flag}</span> {option.label}:
                </span>{' '}
                {option.comparisonNote}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </section>
  );
}
