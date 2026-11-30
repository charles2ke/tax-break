import type { TaxCountry } from '@tax-break/tax-engine';

export interface CountryOption {
  value: TaxCountry;
  label: string;
  flag: string;
  currency: string;
  /** One-line summary of what the calculator does for this country. */
  tagline: string;
  /** Bullet points shown on the landing page. */
  features: string[];
  /** What the simplified salary-only estimate assumes on the country comparison page. */
  comparisonNote: string;
}

export const COUNTRY_OPTIONS: CountryOption[] = [
  {
    value: 'india',
    label: 'India',
    flag: '🇮🇳',
    currency: '₹ INR',
    tagline: 'Full Old vs New Regime comparison with deductions and capital gains.',
    features: [
      'Old vs New Regime comparison with a recommendation',
      'FY 2021-22 to FY 2025-26 slab rates',
      'HRA exemption and house property (self-occupied or let-out)',
      '80C, 80D, 80CCD(1B), 80TTA/80TTB, 80E and 80G deductions',
      'Capital gains under Sections 111A, 112A and 112',
      'Form 26AS upload that pre-fills your income and TDS',
    ],
    comparisonNote:
      'Cheaper of the old and new regimes for a resident below 60, with the salaried standard deduction, the Section 87A rebate, surcharge and 4% cess. No HRA or Chapter VI-A deductions; EPF contributions are not deducted.',
  },
  {
    value: 'ireland',
    label: 'Ireland',
    flag: '🇮🇪',
    currency: '€ EUR',
    tagline: 'Detailed PAYE estimate including USC, PRSI, RSUs and pension relief.',
    features: [
      'Income tax at 20%/40% with your standard rate cut-off point',
      'USC and PRSI on all payroll income',
      'RSU vesting taxed as pay, share sales at 33% CGT',
      'Age-related pension/AVC relief',
      'Medical expenses and rent tax credits',
    ],
    comparisonNote:
      'Single PAYE employee with the personal and employee tax credits, plus USC and PRSI.',
  },
  {
    value: 'netherlands',
    label: 'Netherlands',
    flag: '🇳🇱',
    currency: '€ EUR',
    tagline: 'Box 1, 2 and 3 estimate with the 30% ruling and your own home.',
    features: [
      'Box 1 payroll income including holiday allowance and bonus',
      '30% ruling (30%-regeling) applied to employment income',
      'Owner-occupied home: eigenwoningforfait and mortgage interest',
      'Box 2 substantial interest income',
      'Box 3 deemed return on savings, investments and debts',
    ],
    comparisonNote:
      'Employee below the AOW (state pension) age: Box 1 tax including national insurance premiums, less the general and labour tax credits. No 30% ruling; include any holiday allowance in the salary.',
  },
  {
    value: 'uk',
    label: 'United Kingdom',
    flag: '🇬🇧',
    currency: '£ GBP',
    tagline: 'Detailed 2025/26 estimate with savings, dividends, NI and student loans.',
    features: [
      'Personal allowance taper and basic/higher/additional rate bands',
      'Savings starting rate, personal savings and dividend allowances',
      'Pension and Gift Aid relief that widen your rate bands',
      'Class 1 employee National Insurance',
      'Student loan and postgraduate loan repayments',
    ],
    comparisonNote:
      'Income tax at England, Wales and Northern Ireland rates with the personal allowance (tapered above £100,000), plus Class 1 employee National Insurance. No pension or student loan deductions.',
  },
  {
    value: 'us',
    label: 'United States',
    flag: '🇺🇸',
    currency: '$ USD',
    tagline: 'Federal tax for your filing status plus the income tax of your state.',
    features: [
      'All four filing statuses with 2025 brackets and standard deductions',
      'Standard or itemised deductions and above-the-line adjustments',
      'Qualified dividends and long-term gains at 0%/15%/20%',
      'Child tax credit, payroll, self-employment and net investment income taxes',
      'State income tax for all 50 states and DC',
    ],
    comparisonNote:
      'Federal income tax for a single filer with the standard deduction, plus Social Security and Medicare taxes and, if you choose a state, its income tax.',
  },
  {
    value: 'singapore',
    label: 'Singapore',
    flag: '🇸🇬',
    currency: 'S$ SGD',
    tagline: 'YA 2025 estimate with personal reliefs, donations and the tax rebate.',
    features: [
      'Resident progressive rates from 0% to 24%',
      'Employment, director fee, rental and other income',
      'Earned income, CPF, SRS and family reliefs with the $80,000 cap',
      '250% deduction for approved donations',
      'Personal income tax rebate of 60%, capped at $200',
    ],
    comparisonNote:
      'Tax resident below 55 with earned income relief and the 60% tax rebate capped at S$200. CPF contributions are not deducted.',
  },
];

export function getCountryOption(country: TaxCountry): CountryOption {
  return COUNTRY_OPTIONS.find((option) => option.value === country) ?? COUNTRY_OPTIONS[0];
}
