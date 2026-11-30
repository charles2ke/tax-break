export * from './types';
export {
  getConfig,
  getLatestAssessmentYear,
  listAssessmentYears,
  assessmentYearConfigs,
} from './config';
export { calculateHraExemption } from './calculators/hra';
export { calculateHouseProperty } from './calculators/houseProperty';
export { calculateDeductions } from './calculators/deductions';
export { calculateSlabTax } from './calculators/slabTax';
export { calculateRebate87A } from './calculators/rebate';
export { calculateSurcharge } from './calculators/surcharge';
export { calculateTaxForRegime } from './calculators/regime';
export { compareRegimes } from './calculators/compare';
export { calculateInternationalTax } from './calculators/international';
export {
  compareCountryTaxes,
  COMPARISON_CURRENCIES,
  COUNTRY_CURRENCIES,
  INDICATIVE_EXCHANGE_RATES,
} from './calculators/countryComparison';
export { calculateIrelandTax } from './calculators/ireland';
export { calculateNetherlandsTax } from './calculators/netherlands';
export { calculateUkTax } from './calculators/uk';
export { calculateUsTax } from './calculators/us';
export { calculateSingaporeTax } from './calculators/singapore';
export { calculateUsStateTax, listUsStates, US_STATE_TAX_CONFIGS } from './calculators/usState';
export type { UsStateTaxConfig, UsStateTaxResult } from './calculators/usState';
export { calculateCapitalGains, CAPITAL_GAINS_RATES } from './calculators/capitalGains';
export { calculateAdvanceTax } from './calculators/advanceTax';
export { recommendItrForm } from './calculators/itrRecommender';
export { parseForm26AS } from './parsers/form26as';
export type { Form26ASSummary, Form26ASSectionTotal } from './parsers/form26as';
export { parseCapitalGainsStatement, CapitalGainsStatementError } from './parsers/capitalGainsStatement';
export type {
  CapitalGainsStatementSummary,
  CapitalGainsStatementFormat,
  CapitalGainsTrade,
  CapitalGainsTerm,
  CapitalGainsAssetClass,
  IndiaCapitalGainsTotals,
  UsCapitalGainsTotals,
} from './parsers/capitalGainsStatement';
export { generateItrJson, itrAssessmentYear, ItrJsonError } from './generators/itrJson';
export type {
  GenerateItrJsonOptions,
  ItrTaxpayerDetails,
  TaxesPaidBreakdown,
} from './generators/itrJson';
