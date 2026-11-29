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
  InternationalTaxResult,
  RegimeComparisonResult,
  TaxCalculationInput,
  UsState,
} from '@tax-break/tax-engine';
import { COUNTRY_CURRENCIES } from '@tax-break/tax-engine';
import { AdvanceTaxAndItrSection } from './AdvanceTaxAndItrSection';
import { CurrencyConverter } from './CurrencyConverter';
import { SaveExportActions } from './SaveExportActions';

interface Props {
  result: RegimeComparisonResult | InternationalTaxResult;
  input?: TaxCalculationInput;
  onBack: () => void;
  onRequireLogin?: () => void;
  /** Opens the country comparison for the estimate's gross salary (and US state, if any). */
  onCompareCountries?: (
    annualIncome: number,
    currency: ComparisonCurrency,
    usState?: UsState,
  ) => void;
}

function formatCurrency(amount: number, currency = 'INR'): string {
  return new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
}

/** Pay from employment: the only income the country comparison models. */
function employmentIncome(result: InternationalTaxResult): number {
  switch (result.country) {
    case 'ireland':
      return result.ireland.employmentIncome;
    case 'netherlands':
      return result.netherlands.employmentIncome;
    case 'uk':
      return result.uk.employmentIncome;
    case 'us':
      return result.us.wages;
    case 'singapore':
      return result.singapore.employmentIncome;
  }
}

function ResultsNav({ onBack, onCompare }: { onBack: () => void; onCompare?: () => void }) {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
      <button
        type="button"
        onClick={onBack}
        className="text-sm font-medium text-indigo-600 hover:underline"
      >
        ← Back to form
      </button>
      {onCompare && (
        <button
          type="button"
          onClick={onCompare}
          className="text-sm font-medium text-indigo-600 hover:underline"
        >
          Compare this salary across countries →
        </button>
      )}
    </div>
  );
}

export function ResultsView({ result, input, onBack, onRequireLogin, onCompareCountries }: Props) {
  if ('country' in result) {
    return (
      <InternationalResultsView
        result={result}
        onBack={onBack}
        onCompareCountries={onCompareCountries}
      />
    );
  }
  const { old: oldRegime, new: newRegime, recommendedRegime, savings } = result;
  const recommended = recommendedRegime === 'old' ? oldRegime : newRegime;
  // The new regime taxes all of the salary, including HRA, so this is the full gross salary.
  const grossSalary = Math.round(newRegime.taxableSalaryIncome);

  const chartData = [
    {
      name: 'Old Regime',
      'Total Tax': Math.round(oldRegime.totalTaxLiability),
    },
    {
      name: 'New Regime',
      'Total Tax': Math.round(newRegime.totalTaxLiability),
    },
  ];

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <ResultsNav
        onBack={onBack}
        onCompare={
          onCompareCountries && grossSalary > 0
            ? () => onCompareCountries(grossSalary, 'INR')
            : undefined
        }
      />

      <div className="rounded-lg bg-emerald-50 p-4 text-center">
        <p className="text-sm font-medium text-emerald-800">Recommended Regime</p>
        <p className="text-2xl font-bold capitalize text-emerald-900">{recommendedRegime} Regime</p>
        <p className="text-sm text-emerald-700">
          You save {formatCurrency(savings)} compared to the other regime.
        </p>
      </div>

      <div className="mt-8 grid gap-6 sm:grid-cols-2">
        <RegimeCard title="Old Regime" data={oldRegime} highlighted={recommendedRegime === 'old'} />
        <RegimeCard title="New Regime" data={newRegime} highlighted={recommendedRegime === 'new'} />
      </div>

      <div className="mt-10 h-72 w-full">
        <h3 className="mb-2 text-lg font-semibold text-slate-900">Comparison Chart</h3>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="name" />
            <YAxis />
            <Tooltip formatter={(value) => formatCurrency(Number(value ?? 0))} />
            <Legend />
            <Bar dataKey="Total Tax" fill="#4f46e5" />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="mt-10 overflow-x-auto">
        <h3 className="mb-2 text-lg font-semibold text-slate-900">Detailed Breakdown</h3>
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead>
            <tr>
              <th className="py-2 pr-4 text-left font-semibold text-slate-700">Particulars</th>
              <th className="py-2 pr-4 text-right font-semibold text-slate-700">Old Regime</th>
              <th className="py-2 text-right font-semibold text-slate-700">New Regime</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            <Row
              label="Gross Total Income"
              old={oldRegime.grossTotalIncome}
              newR={newRegime.grossTotalIncome}
            />
            <Row
              label="Total Deductions"
              old={oldRegime.totalDeductions}
              newR={newRegime.totalDeductions}
            />
            <Row
              label="Taxable Income"
              old={oldRegime.taxableIncome}
              newR={newRegime.taxableIncome}
            />
            <Row
              label="Tax Before Rebate"
              old={oldRegime.taxBeforeRebate}
              newR={newRegime.taxBeforeRebate}
            />
            <Row label="Rebate (Sec 87A)" old={oldRegime.rebate} newR={newRegime.rebate} />
            <Row
              label="Tax After Rebate"
              old={oldRegime.taxAfterRebate}
              newR={newRegime.taxAfterRebate}
            />
            <Row label="Surcharge" old={oldRegime.surcharge} newR={newRegime.surcharge} />
            <Row
              label="Capital Gains Tax"
              old={oldRegime.capitalGains.totalCapitalGainsTax}
              newR={newRegime.capitalGains.totalCapitalGainsTax}
            />
            <Row label="Health & Education Cess (4%)" old={oldRegime.cess} newR={newRegime.cess} />
            <tr className="font-semibold">
              <td className="py-2 pr-4">Total Tax Liability</td>
              <td className="py-2 pr-4 text-right">
                {formatCurrency(oldRegime.totalTaxLiability)}
              </td>
              <td className="py-2 text-right">{formatCurrency(newRegime.totalTaxLiability)}</td>
            </tr>
            <Row
              label="Effective Tax Rate"
              old={oldRegime.effectiveTaxRate}
              newR={newRegime.effectiveTaxRate}
              suffix="%"
            />
          </tbody>
        </table>
      </div>

      {input && (
        <AdvanceTaxAndItrSection
          assessmentYear={input.assessmentYear}
          totalTaxLiability={recommended.totalTaxLiability}
          taxAlreadyPaid={input.taxAlreadyPaid ?? 0}
          hasCapitalGains={recommended.capitalGains.totalCapitalGainsIncome > 0}
          hasHouseProperty={Boolean(input.houseProperty)}
          totalIncome={recommended.grossTotalIncome}
        />
      )}

      {input && onRequireLogin && (
        <SaveExportActions input={input} result={result} onRequireLogin={onRequireLogin} />
      )}

      <p className="mt-10 text-xs text-slate-400">
        This calculation is for informational and estimation purposes only. It is not a substitute
        for professional tax advice or official e-filing.
      </p>
    </div>
  );
}

function InternationalResultsView({
  result,
  onBack,
  onCompareCountries,
}: {
  result: InternationalTaxResult;
  onBack: () => void;
  onCompareCountries?: Props['onCompareCountries'];
}) {
  const countryNames: Record<InternationalTaxResult['country'], string> = {
    ireland: 'Ireland',
    netherlands: 'Netherlands',
    uk: 'United Kingdom',
    us: 'United States',
    singapore: 'Singapore',
  };
  const country = countryNames[result.country];
  const grossSalary = Math.round(employmentIncome(result));
  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <ResultsNav
        onBack={onBack}
        onCompare={
          onCompareCountries && grossSalary > 0
            ? () =>
                onCompareCountries(grossSalary, COUNTRY_CURRENCIES[result.country], result.state)
            : undefined
        }
      />
      <h1 className="text-2xl font-bold text-slate-900">{country} income tax estimate</h1>
      <dl className="mt-6 divide-y rounded-lg border border-slate-200 bg-white px-5">
        <InternationalRow
          label="Gross annual income"
          value={result.grossIncome}
          currency={result.currency}
        />
        {result.country === 'ireland' ? (
          <>
            <InternationalRow
              label="Employment income (salary, bonus, benefits, shares vested)"
              value={result.ireland.employmentIncome}
              currency={result.currency}
            />
            {result.ireland.shareVestingIncome > 0 && (
              <InternationalRow
                label="of which share awards vested"
                value={result.ireland.shareVestingIncome}
                currency={result.currency}
              />
            )}
            {result.ireland.otherIncome > 0 && (
              <InternationalRow
                label="Other (non-PAYE) income"
                value={result.ireland.otherIncome}
                currency={result.currency}
              />
            )}
            <InternationalRow
              label="Pension contributions relieved"
              value={result.ireland.pensionRelief}
              currency={result.currency}
            />
          </>
        ) : result.country === 'netherlands' ? (
          <>
            <InternationalRow
              label="Employment income (salary, holiday allowance, bonus, benefits)"
              value={result.netherlands.employmentIncome}
              currency={result.currency}
            />
            {result.netherlands.thirtyPercentExemption > 0 && (
              <InternationalRow
                label="Exempt under the 30% ruling"
                value={result.netherlands.thirtyPercentExemption}
                currency={result.currency}
              />
            )}
            {result.netherlands.otherIncome > 0 && (
              <InternationalRow
                label="Other Box 1 income"
                value={result.netherlands.otherIncome}
                currency={result.currency}
              />
            )}
            {result.netherlands.eigenwoningforfait > 0 && (
              <InternationalRow
                label="Eigenwoningforfait (notional rental value)"
                value={result.netherlands.eigenwoningforfait}
                currency={result.currency}
              />
            )}
            {result.netherlands.mortgageInterestDeduction > 0 && (
              <InternationalRow
                label="Mortgage interest deducted"
                value={result.netherlands.mortgageInterestDeduction}
                currency={result.currency}
              />
            )}
            {result.netherlands.pensionDeduction > 0 && (
              <InternationalRow
                label="Pension contributions deducted"
                value={result.netherlands.pensionDeduction}
                currency={result.currency}
              />
            )}
            {result.netherlands.otherDeductions > 0 && (
              <InternationalRow
                label="Other personal deductions"
                value={result.netherlands.otherDeductions}
                currency={result.currency}
              />
            )}
          </>
        ) : result.country === 'uk' ? (
          <>
            <InternationalRow
              label="Employment income (salary, bonus, benefits)"
              value={result.uk.employmentIncome}
              currency={result.currency}
            />
            {result.uk.otherNonSavingsIncome > 0 && (
              <InternationalRow
                label="Self-employment and rental profit"
                value={result.uk.otherNonSavingsIncome}
                currency={result.currency}
              />
            )}
            {result.uk.savingsInterest > 0 && (
              <InternationalRow
                label="Savings interest"
                value={result.uk.savingsInterest}
                currency={result.currency}
              />
            )}
            {result.uk.dividendIncome > 0 && (
              <InternationalRow
                label="Dividend income"
                value={result.uk.dividendIncome}
                currency={result.currency}
              />
            )}
            {result.uk.pensionRelief > 0 && (
              <InternationalRow
                label="Pension contributions relieved"
                value={result.uk.pensionRelief}
                currency={result.currency}
              />
            )}
            <InternationalRow
              label="Personal allowance"
              value={result.uk.personalAllowance}
              currency={result.currency}
            />
          </>
        ) : result.country === 'singapore' ? (
          <>
            <InternationalRow
              label="Employment income (salary, bonus, fees, benefits)"
              value={result.singapore.employmentIncome}
              currency={result.currency}
            />
            {result.singapore.otherIncome > 0 && (
              <InternationalRow
                label="Rental and other income"
                value={result.singapore.otherIncome}
                currency={result.currency}
              />
            )}
            {result.singapore.employmentExpenses > 0 && (
              <InternationalRow
                label="Employment expenses"
                value={result.singapore.employmentExpenses}
                currency={result.currency}
              />
            )}
            {result.singapore.donationDeduction > 0 && (
              <InternationalRow
                label="Approved donations (250% deduction)"
                value={result.singapore.donationDeduction}
                currency={result.currency}
              />
            )}
            <InternationalRow
              label="Assessable income"
              value={result.singapore.assessableIncome}
              currency={result.currency}
            />
            <InternationalRow
              label="Personal reliefs allowed (capped at S$80,000)"
              value={result.singapore.totalReliefsAllowed}
              currency={result.currency}
            />
          </>
        ) : result.country === 'us' ? (
          <>
            {result.us.preferentialIncome > 0 && (
              <InternationalRow
                label="of which qualified dividends and long-term gains"
                value={result.us.preferentialIncome}
                currency={result.currency}
              />
            )}
            {result.us.adjustments > 0 && (
              <InternationalRow
                label="Above-the-line adjustments"
                value={result.us.adjustments}
                currency={result.currency}
              />
            )}
            <InternationalRow
              label="Adjusted gross income"
              value={result.us.adjustedGrossIncome}
              currency={result.currency}
            />
            <InternationalRow
              label={
                result.us.deductionUsed === result.us.itemizedDeductions &&
                result.us.itemizedDeductions > result.us.standardDeduction
                  ? 'Itemised deductions'
                  : 'Standard deduction'
              }
              value={result.us.deductionUsed}
              currency={result.currency}
            />
          </>
        ) : null}
        <InternationalRow
          label={
            result.country === 'netherlands'
              ? 'Taxable Box 1 income'
              : result.country === 'singapore'
                ? 'Chargeable income'
                : 'Taxable income'
          }
          value={result.taxableIncome}
          currency={result.currency}
        />
        {result.country === 'ireland' && (
          <InternationalRow
            label="Standard rate cut-off point (taxed at 20%)"
            value={result.ireland.standardRateCutOff}
            currency={result.currency}
          />
        )}
        {result.country === 'netherlands' && (
          <>
            <InternationalRow
              label="Box 1 tax (work and home)"
              value={result.netherlands.box1Tax}
              currency={result.currency}
            />
            {result.netherlands.deductionRateAdjustment > 0 && (
              <InternationalRow
                label="of which deduction rate adjustment (relief capped at 37.48%)"
                value={result.netherlands.deductionRateAdjustment}
                currency={result.currency}
              />
            )}
            {result.netherlands.box2Income > 0 && (
              <>
                <InternationalRow
                  label="Box 2 income (substantial interest)"
                  value={result.netherlands.box2Income}
                  currency={result.currency}
                />
                <InternationalRow
                  label="Box 2 tax"
                  value={result.netherlands.box2Tax}
                  currency={result.currency}
                />
              </>
            )}
            {result.netherlands.box3Assets > 0 && (
              <>
                <InternationalRow
                  label="Box 3 assets after debts"
                  value={result.netherlands.box3Assets}
                  currency={result.currency}
                />
                <InternationalRow
                  label="Box 3 tax-free allowance"
                  value={result.netherlands.box3TaxFreeAllowance}
                  currency={result.currency}
                />
                <InternationalRow
                  label="Taxable deemed return"
                  value={result.netherlands.box3DeemedReturn}
                  currency={result.currency}
                />
                <InternationalRow
                  label="Box 3 tax (36%)"
                  value={result.netherlands.box3Tax}
                  currency={result.currency}
                />
              </>
            )}
            <InternationalRow
              label="General tax credit (algemene heffingskorting)"
              value={result.netherlands.generalTaxCredit}
              currency={result.currency}
            />
            <InternationalRow
              label="Labour tax credit (arbeidskorting)"
              value={result.netherlands.labourTaxCredit}
              currency={result.currency}
            />
          </>
        )}
        {result.country === 'uk' && (
          <>
            <InternationalRow
              label="Income tax on earnings and other income"
              value={result.uk.nonSavingsTax}
              currency={result.currency}
            />
            {result.uk.savingsInterest > 0 && (
              <InternationalRow
                label={`Tax on savings interest (£${result.uk.personalSavingsAllowance} allowance)`}
                value={result.uk.savingsTax}
                currency={result.currency}
              />
            )}
            {result.uk.dividendIncome > 0 && (
              <InternationalRow
                label="Tax on dividends (after the £500 allowance)"
                value={result.uk.dividendTax}
                currency={result.currency}
              />
            )}
            <InternationalRow
              label="Employee National Insurance"
              value={result.uk.nationalInsurance}
              currency={result.currency}
            />
            {result.uk.studentLoanRepayment > 0 && (
              <InternationalRow
                label="Student loan repayment"
                value={result.uk.studentLoanRepayment}
                currency={result.currency}
              />
            )}
          </>
        )}
        {result.country === 'singapore' && (
          <>
            <InternationalRow
              label="Income tax before rebate"
              value={result.incomeTax}
              currency={result.currency}
            />
            {result.singapore.taxRebate > 0 && (
              <InternationalRow
                label="Personal income tax rebate (60%, capped at S$200)"
                value={result.singapore.taxRebate}
                currency={result.currency}
              />
            )}
          </>
        )}
        {result.country === 'us' ? (
          <>
            <InternationalRow
              label="Federal tax on ordinary income"
              value={result.us.ordinaryTax}
              currency={result.currency}
            />
            {result.us.capitalGainsTax > 0 && (
              <InternationalRow
                label="Federal tax on qualified dividends and long-term gains"
                value={result.us.capitalGainsTax}
                currency={result.currency}
              />
            )}
            {result.us.childTaxCredit > 0 && (
              <InternationalRow
                label="Child tax credit and credit for other dependents"
                value={result.us.childTaxCredit}
                currency={result.currency}
              />
            )}
            {result.us.ficaTax > 0 && (
              <InternationalRow
                label="Social Security and Medicare tax"
                value={result.us.ficaTax}
                currency={result.currency}
              />
            )}
            {result.us.selfEmploymentTax > 0 && (
              <InternationalRow
                label="Self-employment tax"
                value={result.us.selfEmploymentTax}
                currency={result.currency}
              />
            )}
            {result.us.additionalMedicareTax > 0 && (
              <InternationalRow
                label="Additional Medicare tax (0.9%)"
                value={result.us.additionalMedicareTax}
                currency={result.currency}
              />
            )}
            {result.us.netInvestmentIncomeTax > 0 && (
              <InternationalRow
                label="Net investment income tax (3.8%)"
                value={result.us.netInvestmentIncomeTax}
                currency={result.currency}
              />
            )}
            {result.stateTax !== undefined && (
              <InternationalRow
                label={`Estimated state income tax (${result.state})`}
                value={result.stateTax}
                currency={result.currency}
              />
            )}
          </>
        ) : result.taxCredits > 0 &&
          result.country !== 'netherlands' &&
          result.country !== 'singapore' ? (
          <>
            <InternationalRow
              label="Income tax before credits"
              value={result.incomeTax}
              currency={result.currency}
            />
            <InternationalRow
              label="Tax credits"
              value={result.taxCredits}
              currency={result.currency}
            />
          </>
        ) : null}
        {result.country === 'ireland' && (
          <>
            <InternationalRow
              label="Universal Social Charge (USC)"
              value={result.ireland.universalSocialCharge}
              currency={result.currency}
            />
            <InternationalRow
              label="Employee PRSI"
              value={result.ireland.prsi}
              currency={result.currency}
            />
            {(result.ireland.capitalGain !== 0 || result.ireland.capitalGainsTax > 0) && (
              <>
                <InternationalRow
                  label="Chargeable gain on shares sold"
                  value={result.ireland.capitalGain}
                  currency={result.currency}
                />
                <InternationalRow
                  label="Gain after the €1,270 annual exemption"
                  value={result.ireland.taxableCapitalGain}
                  currency={result.currency}
                />
                <InternationalRow
                  label="Capital gains tax (33%)"
                  value={result.ireland.capitalGainsTax}
                  currency={result.currency}
                />
              </>
            )}
          </>
        )}
        <InternationalRow
          label={result.country === 'singapore' ? 'Tax payable' : 'Total estimated tax'}
          value={result.totalTaxLiability}
          currency={result.currency}
          strong
        />
        {result.country === 'ireland' && (
          <InternationalRow
            label="Net income after tax"
            value={result.ireland.netIncome}
            currency={result.currency}
          />
        )}
        {result.country === 'netherlands' && (
          <InternationalRow
            label="Net income after tax"
            value={result.netherlands.netIncome}
            currency={result.currency}
          />
        )}
        {result.country === 'uk' && (
          <InternationalRow
            label="Net income after tax"
            value={result.uk.netIncome}
            currency={result.currency}
          />
        )}
        {result.country === 'us' && (
          <InternationalRow
            label="Net income after tax"
            value={result.us.netIncome}
            currency={result.currency}
          />
        )}
        {result.country === 'singapore' && (
          <InternationalRow
            label="Net income after tax"
            value={result.singapore.netIncome}
            currency={result.currency}
          />
        )}
        <InternationalRow label="Effective tax rate" value={result.effectiveTaxRate} suffix="%" />
      </dl>
      <CurrencyConverter
        amount={result.totalTaxLiability}
        currency={result.currency}
        label="Total estimated tax"
      />
      <p className="mt-8 text-xs text-slate-400">
        This resident-individual estimate excludes most additional payroll/social-security
        contributions, local taxes, and other country-specific reliefs. It only applies tax credits
        where they are shown above.
        {result.country === 'ireland' &&
          ' Irish figures use the 2025 bands, credits, USC rates and the 4.1% Class A employee' +
            ' PRSI rate, and assume you are under 70 with no medical card. The PRSI tapered' +
            ' credit for low weekly earnings and the reduced USC rates for medical card holders' +
            ' are not applied.'}
        {result.country === 'uk' &&
          ' UK figures use the 2025/26 England, Wales and Northern Ireland rates, the personal,' +
            ' savings and dividend allowances, Class 1 employee National Insurance and student' +
            ' loan repayments. Scottish rates, Class 2/4 National Insurance and the marriage' +
            ' allowance are not applied.'}
        {result.country === 'us' &&
          ' US figures use the 2025 federal brackets for your filing status, the standard or' +
            ' itemised deduction, preferential capital gains rates, the child tax credit, payroll' +
            ' taxes and the net investment income tax. State tax is estimated with single-filer' +
            ' brackets, and city and county income taxes are not included.'}
        {result.country === 'singapore' &&
          ' Singapore figures use the Year of Assessment 2025 resident rates, the $80,000 personal' +
            ' relief cap and the 60% tax rebate capped at $200. Employer CPF contributions and the' +
            ' Working Mother\'s Child Relief are not modelled.'}
        {result.country === 'netherlands' &&
          ' Dutch figures use the 2025 Box 1, Box 2 and Box 3 rates for a taxpayer below the AOW' +
            ' age, including the general and labour tax credits and the 37.48% cap on relief for' +
            ' mortgage interest and personal deductions. There is no provincial or municipal' +
            ' income tax. Income-dependent healthcare contributions and allowances (toeslagen)' +
            ' are not included.'}{' '}
        Confirm your return with the official filing service or a qualified professional.
      </p>
    </div>
  );
}

function InternationalRow({
  label,
  value,
  currency,
  suffix,
  strong = false,
}: {
  label: string;
  value: number;
  currency?: string;
  suffix?: string;
  strong?: boolean;
}) {
  return (
    <div
      className={`flex justify-between py-3 ${strong ? 'font-semibold text-slate-900' : 'text-slate-700'}`}
    >
      <dt>{label}</dt>
      <dd>{suffix ? `${value.toFixed(2)}${suffix}` : formatCurrency(value, currency)}</dd>
    </div>
  );
}

function Row({
  label,
  old,
  newR,
  suffix,
}: {
  label: string;
  old: number;
  newR: number;
  suffix?: string;
}) {
  const format = (v: number) => (suffix ? `${v.toFixed(2)}${suffix}` : formatCurrency(v));
  return (
    <tr>
      <td className="py-2 pr-4 text-slate-600">{label}</td>
      <td className="py-2 pr-4 text-right text-slate-800">{format(old)}</td>
      <td className="py-2 text-right text-slate-800">{format(newR)}</td>
    </tr>
  );
}

function RegimeCard({
  title,
  data,
  highlighted,
}: {
  title: string;
  data: RegimeComparisonResult['old'];
  highlighted: boolean;
}) {
  return (
    <div
      className={`rounded-lg border p-5 shadow-sm ${
        highlighted ? 'border-emerald-400 bg-emerald-50' : 'border-slate-200 bg-white'
      }`}
    >
      <h3 className="text-base font-semibold text-slate-900">{title}</h3>
      <p className="mt-2 text-3xl font-bold text-slate-900">
        {formatCurrency(data.totalTaxLiability)}
      </p>
      <p className="text-xs text-slate-500">Effective rate: {data.effectiveTaxRate.toFixed(2)}%</p>
    </div>
  );
}
