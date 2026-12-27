import { useEffect, useState } from 'react';
import { AlertCircle, BarChart3, CalendarDays, CalendarRange, Flower2, MapPin, RefreshCw } from 'lucide-react';
import { ControlPanel } from './components/ControlPanel';
import { KpiCards } from './components/KpiCards';
import { TemperatureRangeChart } from './components/TemperatureRangeChart';
import { RainSunshineChart } from './components/RainSunshineChart';
import { EtuProgressChart } from './components/EtuProgressChart';
import { MonthlyOverviewChart } from './components/MonthlyOverviewChart';
import { ScenarioDistributionChart } from './components/ScenarioDistributionChart';
import { ComparisonTable } from './components/ComparisonTable';
import { CareGuidanceCard } from './components/CareGuidanceCard';
import { WeatherSummaryTable } from './components/WeatherSummaryTable';
import { analyzeMai, compareMai, fetchTetYears } from './services/api';
import type {
  BudSize,
  ChartTab,
  MaiAnalysisResponse,
  MaiComparisonResponse,
  MaiVariety,
  PlantingMedium,
  TetYearInfo,
  ViewMode,
} from './types/mai';

const FALLBACK_TET_YEARS: TetYearInfo[] = [
  { year: 2026, canChi: 'Bính Ngọ', solarDate: '2026-02-17', displayLabel: '2026 - Bính Ngọ: 17/02/2026' },
  { year: 2027, canChi: 'Đinh Mùi', solarDate: '2027-02-06', displayLabel: '2027 - Đinh Mùi: 06/02/2027' },
  { year: 2028, canChi: 'Mậu Thân', solarDate: '2028-01-26', displayLabel: '2028 - Mậu Thân: 26/01/2028' },
  { year: 2029, canChi: 'Kỷ Dậu', solarDate: '2029-02-13', displayLabel: '2029 - Kỷ Dậu: 13/02/2029' },
  { year: 2030, canChi: 'Canh Tuất', solarDate: '2030-02-03', displayLabel: '2030 - Canh Tuất: 03/02/2030' },
  { year: 2031, canChi: 'Tân Hợi', solarDate: '2031-01-23', displayLabel: '2031 - Tân Hợi: 23/01/2031' },
  { year: 2032, canChi: 'Nhâm Tý', solarDate: '2032-02-11', displayLabel: '2032 - Nhâm Tý: 11/02/2032' },
  { year: 2033, canChi: 'Quý Sửu', solarDate: '2033-01-31', displayLabel: '2033 - Quý Sửu: 31/01/2033' },
  { year: 2034, canChi: 'Giáp Dần', solarDate: '2034-02-19', displayLabel: '2034 - Giáp Dần: 19/02/2034' },
  { year: 2035, canChi: 'Ất Mão', solarDate: '2035-02-08', displayLabel: '2035 - Ất Mão: 08/02/2035' },
];

export default function App() {
  const [tetYears, setTetYears] = useState<TetYearInfo[]>(FALLBACK_TET_YEARS);
  const [viewMode, setViewMode] = useState<ViewMode>('MaiTa5Canh');
  const [budSize, setBudSize] = useState<BudSize>('Medium');
  const [plantingMedium, setPlantingMedium] = useState<PlantingMedium>('Pot');
  const [tetYear, setTetYear] = useState<number>(2027);
  const [tempOffset, setTempOffset] = useState<number>(0);
  const [debouncedTempOffset, setDebouncedTempOffset] = useState<number>(0);
  const [compareChartTab, setCompareChartTab] = useState<MaiVariety>('MaiTa5Canh');
  const [chartTab, setChartTab] = useState<ChartTab>('daily');
  const [mobileChartTab, setMobileChartTab] = useState<'temp' | 'rain' | 'progress' | 'monthly' | 'scenarios'>('temp');

  const [analysis, setAnalysis] = useState<MaiAnalysisResponse | null>(null);
  const [comparison, setComparison] = useState<MaiComparisonResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState<number>(0);

  // Load supported Vietnamese Tet years from backend
  useEffect(() => {
    const controller = new AbortController();
    fetchTetYears(controller.signal)
      .then((list) => {
        if (list.length > 0) {
          setTetYears(list);
        }
      })
      .catch(() => {
        // Fallback table already loaded
      });
    return () => controller.abort();
  }, []);

  // Debounce SeasonalTempOffset slider changes (300ms)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedTempOffset(tempOffset);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [tempOffset]);

  // Fetch analysis or comparison whenever inputs change
  useEffect(() => {
    const controller = new AbortController();
    setIsLoading(true);
    setError(null);

    if (viewMode === 'Compare') {
      compareMai(
        {
          budSize,
          plantingMedium,
          tetYear,
          seasonalTempOffset: debouncedTempOffset,
        },
        controller.signal
      )
        .then((res) => {
          setComparison(res);
          setIsLoading(false);
        })
        .catch((err: unknown) => {
          if ((err instanceof DOMException || err instanceof Error) && err.name === 'AbortError') return;
          setError(err instanceof Error ? err.message : 'Không thể tải dữ liệu phân tích.');
          setIsLoading(false);
        });
    } else {
      analyzeMai(
        {
          variety: viewMode,
          budSize,
          plantingMedium,
          tetYear,
          seasonalTempOffset: debouncedTempOffset,
        },
        controller.signal
      )
        .then((res) => {
          setAnalysis(res);
          setIsLoading(false);
        })
        .catch((err: unknown) => {
          if ((err instanceof DOMException || err instanceof Error) && err.name === 'AbortError') return;
          setError(err instanceof Error ? err.message : 'Không thể tải dữ liệu phân tích.');
          setIsLoading(false);
        });
    }

    return () => controller.abort();
  }, [viewMode, budSize, plantingMedium, tetYear, debouncedTempOffset, reloadTick]);

  const activeChartData =
    viewMode === 'Compare'
      ? compareChartTab === 'MaiTa5Canh'
        ? comparison?.maiTa5Canh ?? null
        : comparison?.maiHongDiep ?? null
      : analysis;

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#faf8f5] pb-12">
      {/* Header */}
      <header className="border-b border-amber-200/70 bg-gradient-to-r from-amber-600 via-amber-500 to-yellow-500 text-white shadow-sm">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-3.5 py-4 sm:px-6 sm:py-5 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/20 backdrop-blur sm:h-12 sm:w-12 sm:rounded-2xl">
              <Flower2 className="h-6 w-6 text-yellow-50 sm:h-7 sm:w-7" />
            </div>
            <div>
              <h1 className="text-lg font-extrabold tracking-tight sm:text-2xl">
                Mai Vàng Đà Nẵng
              </h1>
              <p className="text-xs font-medium text-amber-50 sm:text-sm">
                Xem lịch lặt lá mai theo thời tiết Đà Nẵng để hoa nở rộ đúng Mùng 1 Tết - Nguyễn Hữu Hoài Linh
              </p>
            </div>
          </div>

          <div className="hidden items-center gap-2 rounded-full bg-white/15 px-3.5 py-1.5 text-xs font-semibold backdrop-blur sm:flex">
            <MapPin className="h-3.5 w-3.5" />
            <span>Đà Nẵng</span>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl space-y-4 px-3.5 pt-4 sm:space-y-6 sm:px-6 sm:pt-6 lg:px-8">
        <ControlPanel
          viewMode={viewMode}
          onViewModeChange={setViewMode}
          budSize={budSize}
          onBudSizeChange={setBudSize}
          plantingMedium={plantingMedium}
          onPlantingMediumChange={setPlantingMedium}
          tetYear={tetYear}
          onTetYearChange={setTetYear}
          tetYears={tetYears}
          tempOffset={tempOffset}
          onTempOffsetChange={setTempOffset}
          isLoading={isLoading}
        />

        {error && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3.5 text-sm text-rose-800">
            <div className="flex items-center gap-2.5">
              <AlertCircle className="h-5 w-5 shrink-0 text-rose-600" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={() => setReloadTick((n) => n + 1)}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700"
            >
              <RefreshCw className="h-4 w-4" />
              Thử lại
            </button>
          </div>
        )}

        {/* Compare Mode */}
        {viewMode === 'Compare' && comparison && (
          <div className="space-y-6">
            <ComparisonTable
              comparison={comparison}
              onInspectVariety={(variety) => setCompareChartTab(variety)}
            />

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Biểu đồ &amp; phân tích chi tiết cho:
              </span>
              <div className="inline-flex rounded-xl bg-slate-200/70 p-1">
                <button
                  type="button"
                  onClick={() => setCompareChartTab('MaiTa5Canh')}
                  className={`min-h-[44px] rounded-lg px-3 py-1.5 text-xs font-bold transition md:min-h-[36px] ${compareChartTab === 'MaiTa5Canh'
                      ? 'bg-white text-amber-900 shadow-xs'
                      : 'text-slate-700 hover:text-slate-900'
                    }`}
                >
                  Mai Ta (5 cánh)
                </button>
                <button
                  type="button"
                  onClick={() => setCompareChartTab('MaiHongDiep')}
                  className={`min-h-[44px] rounded-lg px-3 py-1.5 text-xs font-bold transition md:min-h-[36px] ${compareChartTab === 'MaiHongDiep'
                      ? 'bg-white text-rose-900 shadow-xs'
                      : 'text-slate-700 hover:text-slate-900'
                    }`}
                >
                  Mai Hồng Diệp
                </button>
              </div>
            </div>

            {activeChartData && (
              <CareGuidanceCard
                variety={compareChartTab}
                budSize={budSize}
                plantingMedium={plantingMedium}
                tetYear={tetYear}
                seasonalTempOffset={tempOffset}
                analysis={activeChartData}
              />
            )}
          </div>
        )}

        {/* Single Variety KPIs */}
        {viewMode !== 'Compare' && analysis && (
          <div className="space-y-4">
            <KpiCards data={analysis} />
            <CareGuidanceCard
              variety={viewMode}
              budSize={budSize}
              plantingMedium={plantingMedium}
              tetYear={tetYear}
              seasonalTempOffset={tempOffset}
              analysis={analysis}
            />
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setViewMode('Compare')}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-amber-300 bg-white px-4 py-2 text-sm font-bold text-amber-900 shadow-xs transition hover:bg-amber-50 sm:w-auto sm:text-xs"
              >
                So sánh nhanh với {viewMode === 'MaiTa5Canh' ? 'Mai Hồng Diệp' : 'Mai Ta (5 cánh)'} →
              </button>
            </div>
          </div>
        )}

        {/* Loading Skeleton */}
        {isLoading && !activeChartData && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="h-36 animate-pulse rounded-2xl border border-slate-200 bg-white/80 p-5"
              />
            ))}
          </div>
        )}

        {/* Weather Summary Table & Charts */}
        {activeChartData && (
          <div className="space-y-6">
            <WeatherSummaryTable phases={activeChartData.weatherSummaryPhases} />

            {/* Mobile single-chart pill tabs (< md) */}
            <div className="space-y-3 md:hidden">
              <div className="relative">
                <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1 pr-10">
                  {(
                    [
                      { key: 'temp', label: 'Nhiệt độ' },
                      { key: 'rain', label: 'Mưa & Nắng' },
                      { key: 'progress', label: 'Tiến độ nụ' },
                      { key: 'monthly', label: 'Theo tháng' },
                      { key: 'scenarios', label: '10 năm qua' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setMobileChartTab(tab.key)}
                      className={`min-h-[44px] shrink-0 whitespace-nowrap rounded-full border px-3 py-2 text-sm font-bold transition ${mobileChartTab === tab.key
                          ? 'border-amber-600 bg-amber-600 text-white shadow-sm'
                          : 'border-amber-200 bg-white text-slate-800 hover:bg-amber-50'
                        }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-[#faf8f5] via-[#faf8f5]/85 to-transparent"
                />
              </div>

              {mobileChartTab === 'temp' && <TemperatureRangeChart data={activeChartData} />}
              {mobileChartTab === 'rain' && <RainSunshineChart data={activeChartData} />}
              {mobileChartTab === 'progress' && <EtuProgressChart data={activeChartData} />}
              {mobileChartTab === 'monthly' && <MonthlyOverviewChart data={activeChartData} />}
              {mobileChartTab === 'scenarios' && <ScenarioDistributionChart data={activeChartData} />}
            </div>

            {/* Desktop grouped chart view (md+) */}
            <div className="hidden space-y-5 md:block">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex rounded-xl border border-amber-200/80 bg-white p-1 shadow-xs">
                  <button
                    type="button"
                    onClick={() => setChartTab('daily')}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${chartTab === 'daily'
                        ? 'bg-amber-600 text-white shadow-xs'
                        : 'text-slate-700 hover:bg-amber-50 hover:text-amber-900'
                      }`}
                  >
                    <CalendarDays className="h-3.5 w-3.5" />
                    Theo ngày
                  </button>
                  <button
                    type="button"
                    onClick={() => setChartTab('monthly')}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${chartTab === 'monthly'
                        ? 'bg-amber-600 text-white shadow-xs'
                        : 'text-slate-700 hover:bg-amber-50 hover:text-amber-900'
                      }`}
                  >
                    <CalendarRange className="h-3.5 w-3.5" />
                    Theo tháng
                  </button>
                  <button
                    type="button"
                    onClick={() => setChartTab('scenarios')}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${chartTab === 'scenarios'
                        ? 'bg-amber-600 text-white shadow-xs'
                        : 'text-slate-700 hover:bg-amber-50 hover:text-amber-900'
                      }`}
                  >
                    <BarChart3 className="h-3.5 w-3.5" />
                    10 mùa Tết gần đây
                  </button>
                </div>
                {chartTab === 'daily' && (
                  <span className="text-xs text-slate-600">
                    Rê chuột vào một ngày để đồng bộ cả 3 biểu đồ
                  </span>
                )}
              </div>

              {chartTab === 'daily' && (
                <div className="space-y-5">
                  <TemperatureRangeChart data={activeChartData} />
                  <RainSunshineChart data={activeChartData} />
                  <EtuProgressChart data={activeChartData} />
                </div>
              )}

              {chartTab === 'monthly' && <MonthlyOverviewChart data={activeChartData} />}

              {chartTab === 'scenarios' && <ScenarioDistributionChart data={activeChartData} />}
            </div>
          </div>
        )}
      </main>

      <footer className="mx-auto mt-10 max-w-7xl px-4 text-center text-sm text-slate-600 sm:px-6 lg:px-8">
        Dữ liệu thời tiết Đà Nẵng cập nhật tự động kết hợp kinh nghiệm 10 mùa Tết gần đây.
        Lịch Âm được tính chuẩn theo giờ Việt Nam.
      </footer>
    </div>
  );
}
