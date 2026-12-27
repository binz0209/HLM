export type MaiVariety = 'MaiTa5Canh' | 'MaiHongDiep';
export type ViewMode = MaiVariety | 'Compare';
export type BudSize = 'Small' | 'Medium' | 'Large';
export type PlantingMedium = 'Pot' | 'Ground';
export type ChartTab = 'daily' | 'monthly' | 'scenarios';

export interface TetYearInfo {
  year: number;
  canChi: string;
  solarDate: string;
  displayLabel: string;
}

export interface LunarDateDisplay {
  solarDate: string;
  solarFormatted: string;
  lunarFormatted: string;
  daysBeforeTet: number;
}

export interface ScenarioResult {
  year: number;
  defoliationDate: string;
  defoliationLunar: string;
  daysBeforeTet: number;
  huskCrackDate: string;
  avgTemp: number;
  totalRain: number;
}

export interface MonthlySummaryDto {
  monthLabel: string;
  currentAvgTemp: number;
  historicalAvgTemp: number;
  currentTotalRainMm: number;
  historicalTotalRainMm: number;
  currentAvgSunshineHours: number;
  historicalAvgSunshineHours: number;
}

export interface TimelineDayDto {
  date: string;
  label: string;
  lunarLabel: string;
  source: 'Observed' | 'Forecast' | 'Historical' | string;
  isForecast: boolean;
  tMax: number;
  tMin: number;
  tempAvg: number;
  tempRange: [number, number];
  diurnalAmplitude: number;
  precipitation: number;
  sunshineHours: number;
  dailyEtu: number;
  cumulativeEtu: number | null;
  tMaxForecast: number | null;
  tMinForecast: number | null;
  tMaxHistorical: number | null;
  tMinHistorical: number | null;
}

export interface CareStepDto {
  stage: string;
  advice: string;
}

export interface DefaultGuidanceDto {
  summary: string;
  whyThisDate: string[];
  careTimeline: CareStepDto[];
}

export interface WeatherSummaryPhase {
  periodLabel: string;
  lunarRange: string;
  tempMin: number;
  tempMax: number;
  rainyDays: number;
  avgSunshineHours: number;
  conditionSummary: string;
  dataBasis: 'Dự báo thực tế' | 'Tham khảo nhiều năm' | string;
  containsDefoliationDate: boolean;
  containsHuskCrackDate: boolean;
}

export interface MaiAnalysisResponse {
  variety: MaiVariety;
  varietyName: string;
  tetInfo: TetYearInfo;
  seasonalTempOffset: number;
  baseEtu: number;
  budFactor: number;
  mediumFactor: number;
  requiredEtu: number;
  huskCrackRatio: number;
  recommendedWindowStart: LunarDateDisplay;
  recommendedWindowEnd: LunarDateDisplay;
  medianDate: LunarDateDisplay;
  originalMedianDate: LunarDateDisplay | null;
  safetyFilterApplied: boolean;
  weatherWarning: string | null;
  expectedHuskCrackDate: LunarDateDisplay;
  scenarioDistribution: ScenarioResult[];
  dailyTimeline: TimelineDayDto[];
  monthlySummaries: MonthlySummaryDto[];
  defaultGuidance: DefaultGuidanceDto;
  weatherSummaryPhases: WeatherSummaryPhase[];
}

export interface MaiComparisonResponse {
  tetInfo: TetYearInfo;
  seasonalTempOffset: number;
  maiTa5Canh: MaiAnalysisResponse;
  maiHongDiep: MaiAnalysisResponse;
}

export interface AnalyzeRequest {
  variety: MaiVariety;
  budSize: BudSize;
  plantingMedium: PlantingMedium;
  tetYear: number;
  seasonalTempOffset: number;
}

export interface CompareRequest {
  budSize: BudSize;
  plantingMedium: PlantingMedium;
  tetYear: number;
  seasonalTempOffset: number;
}

export type AiRiskLevel = 'Low' | 'Medium' | 'High';

export interface AiStatusResponse {
  isServerKeyConfigured: boolean;
  model: string;
}

export interface AiExplanationResponse {
  headline: string;
  whyThisDate: string[];
  weatherImpact: string;
  varietyAdvice: string;
  careChecklist: string[];
  riskLevel: AiRiskLevel;
  model: string;
  fromCache: boolean;
}
