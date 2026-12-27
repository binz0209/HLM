import { useState } from 'react';
import {
  CalendarDays,
  ChevronDown,
  ChevronUp,
  Minus,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Sprout,
  Thermometer,
} from 'lucide-react';
import type { BudSize, PlantingMedium, TetYearInfo, ViewMode } from '../types/mai';

interface ControlPanelProps {
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  budSize: BudSize;
  onBudSizeChange: (size: BudSize) => void;
  plantingMedium: PlantingMedium;
  onPlantingMediumChange: (medium: PlantingMedium) => void;
  tetYear: number;
  onTetYearChange: (year: number) => void;
  tetYears: TetYearInfo[];
  tempOffset: number;
  onTempOffsetChange: (offset: number) => void;
  isLoading: boolean;
}

const VARIETY_OPTIONS: { value: ViewMode; label: string; sub: string }[] = [
  { value: 'MaiTa5Canh', label: 'Mai Ta 5 cánh', sub: 'Nở chậm, lặt sớm' },
  { value: 'MaiHongDiep', label: 'Mai Hồng Diệp', sub: 'Nhạy nắng, nở nhanh' },
  { value: 'Compare', label: 'So sánh cả 2', sub: 'Xem cả hai' },
];

const BUD_OPTIONS: { value: BudSize; label: string; sub: string }[] = [
  { value: 'Small', label: 'Nụ kim', sub: 'Nụ nhỏ' },
  { value: 'Medium', label: 'Nụ vừa', sub: 'Cân đối' },
  { value: 'Large', label: 'Nụ to', sub: 'Nụ lớn' },
];

const MEDIUM_OPTIONS: { value: PlantingMedium; label: string; sub: string }[] = [
  { value: 'Pot', label: 'Trồng chậu', sub: 'Thoát nước tốt' },
  { value: 'Ground', label: 'Trồng đất', sub: 'Giữ ẩm lâu' },
];

function clampOffset(value: number): number {
  const clamped = Math.max(-2, Math.min(2, value));
  return Math.round(clamped * 10) / 10;
}

export function ControlPanel({
  viewMode,
  onViewModeChange,
  budSize,
  onBudSizeChange,
  plantingMedium,
  onPlantingMediumChange,
  tetYear,
  onTetYearChange,
  tetYears,
  tempOffset,
  onTempOffsetChange,
  isLoading,
}: ControlPanelProps) {
  const [isMobileOpen, setIsMobileOpen] = useState(false);

  const offsetLabel =
    tempOffset > 0.05
      ? `+${tempOffset.toFixed(1)}°C (Nắng ấm hơn)`
      : tempOffset < -0.05
        ? `${tempOffset.toFixed(1)}°C (Rét hơn)`
        : 'Bình thường (0°C)';
  const offsetColor =
    tempOffset > 0.05
      ? 'bg-amber-100 text-amber-900 border-amber-300'
      : tempOffset < -0.05
        ? 'bg-sky-100 text-sky-900 border-sky-300'
        : 'bg-slate-100 text-slate-800 border-slate-300';

  const varietyLabel = VARIETY_OPTIONS.find((v) => v.value === viewMode)?.label ?? 'Mai Ta 5 cánh';
  const budLabel = BUD_OPTIONS.find((b) => b.value === budSize)?.label ?? 'Nụ vừa';
  const mediumLabel = MEDIUM_OPTIONS.find((m) => m.value === plantingMedium)?.label ?? 'Trồng chậu';
  const summaryOffset =
    Math.abs(tempOffset) > 0.05
      ? ` • ${tempOffset > 0 ? '+' : ''}${tempOffset.toFixed(1)}°C`
      : '';

  return (
    <section className="rounded-2xl border border-amber-200/80 bg-white p-3.5 shadow-sm sm:p-5">
      {/* Mobile compact summary pill & toggle */}
      <div className="flex flex-col gap-2.5 md:hidden">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="text-xs font-bold uppercase tracking-wide text-amber-800">
              Cây mai đang xem
            </div>
            <p className="mt-0.5 text-sm font-semibold leading-snug text-slate-900">
              {varietyLabel} • {budLabel} • {mediumLabel} • Tết {tetYear}
              {summaryOffset}
            </p>
          </div>
          {isLoading && (
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800">
              <span className="h-2 w-2 animate-pulse rounded-full bg-amber-600" />
              Đang tải
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => setIsMobileOpen((open) => !open)}
          aria-expanded={isMobileOpen}
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 text-sm font-bold text-amber-900 transition hover:bg-amber-100 active:scale-[0.99]"
        >
          <SlidersHorizontal className="h-4 w-4 text-amber-700" />
          <span>{isMobileOpen ? 'Thu gọn bộ lọc' : 'Thay đổi thông tin'}</span>
          {isMobileOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </button>
      </div>

      {/* Desktop header */}
      <div className="mb-4 hidden flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 md:flex">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-100 text-amber-700">
            <SlidersHorizontal className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-sm font-bold text-slate-900">Thông tin cây mai &amp; thời tiết dự kiến</h2>
            <p className="text-xs text-slate-600">Chọn tình trạng cây mai nhà bạn để xem ngày lặt lá phù hợp</p>
          </div>
        </div>
        {isLoading && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">
            <span className="h-2 w-2 animate-pulse rounded-full bg-amber-600" />
            Đang cập nhật...
          </span>
        )}
      </div>

      {/* Form body: collapsible on mobile, always visible on md+ */}
      <div className={`${isMobileOpen ? 'mt-4 block border-t border-slate-100 pt-4' : 'hidden'} md:mt-0 md:block md:border-t-0 md:pt-0`}>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:gap-5">
          {/* Variety selector */}
          <div className="lg:col-span-4">
            <label className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-700">
              <Sprout className="h-4 w-4 text-amber-600" />
              Giống mai
            </label>
            <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100 p-1">
              {VARIETY_OPTIONS.map((opt) => {
                const active = viewMode === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onViewModeChange(opt.value)}
                    className={`min-h-[44px] rounded-lg px-2 py-2 text-center transition-all ${
                      active
                        ? 'bg-amber-600 text-white shadow-sm'
                        : 'text-slate-800 hover:bg-white/80'
                    }`}
                  >
                    <div className="text-xs font-bold leading-tight">{opt.label}</div>
                    <div
                      className={`mt-0.5 hidden text-[11px] sm:block ${
                        active ? 'text-amber-50' : 'text-slate-600'
                      }`}
                    >
                      {opt.sub}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Bud size */}
          <div className="lg:col-span-3">
            <label className="mb-2 block text-xs font-bold uppercase tracking-wide text-slate-700">
              Kích cỡ nụ hoa
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              {BUD_OPTIONS.map((opt) => {
                const active = budSize === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onBudSizeChange(opt.value)}
                    className={`min-h-[44px] rounded-xl border px-2 py-2 text-center transition-all ${
                      active
                        ? 'border-amber-500 bg-amber-50 text-amber-950 shadow-xs'
                        : 'border-slate-200 bg-white text-slate-800 hover:border-amber-300'
                    }`}
                  >
                    <div className="text-xs font-bold">{opt.label}</div>
                    <div className="text-[11px] text-slate-600">{opt.sub}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Planting medium */}
          <div className="lg:col-span-2">
            <label className="mb-2 block text-xs font-bold uppercase tracking-wide text-slate-700">
              Môi trường trồng
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              {MEDIUM_OPTIONS.map((opt) => {
                const active = plantingMedium === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onPlantingMediumChange(opt.value)}
                    className={`min-h-[44px] rounded-xl border px-2 py-2 text-center transition-all ${
                      active
                        ? 'border-amber-500 bg-amber-50 text-amber-950 shadow-xs'
                        : 'border-slate-200 bg-white text-slate-800 hover:border-amber-300'
                    }`}
                  >
                    <div className="text-xs font-bold">{opt.label}</div>
                    <div className="text-[11px] text-slate-600">{opt.sub}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Target Tet Year */}
          <div className="lg:col-span-3">
            <label
              htmlFor="tet-year-select"
              className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-700"
            >
              <CalendarDays className="h-4 w-4 text-amber-600" />
              Mùa Tết mục tiêu
            </label>
            <select
              id="tet-year-select"
              value={tetYear}
              onChange={(e) => onTetYearChange(Number(e.target.value))}
              className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-900 shadow-xs outline-none transition focus:border-amber-500 focus:ring-2 focus:ring-amber-200"
            >
              {tetYears.map((t) => (
                <option key={t.year} value={t.year}>
                  {t.displayLabel}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Weather Expectation Slider with thumb-friendly - / + buttons */}
        <div className="mt-4 rounded-xl border border-slate-200/80 bg-stone-50/90 px-3.5 py-3.5 sm:mt-5 sm:px-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Thermometer className="h-4 w-4 shrink-0 text-amber-600" />
              <span className="text-sm font-bold text-slate-900">
                Dự đoán thời tiết sắp tới
              </span>
              <span className="hidden text-xs text-slate-600 sm:inline">
                — Kéo sang trái nếu nghĩ năm nay rét hơn, sang phải nếu nắng ấm hơn
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className={`rounded-full border px-2.5 py-1 text-xs font-bold tabular-nums ${offsetColor}`}>
                {offsetLabel}
              </span>
              {Math.abs(tempOffset) > 0.01 && (
                <button
                  type="button"
                  onClick={() => onTempOffsetChange(0)}
                  className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:border-amber-300 hover:text-amber-800 md:min-h-[32px] md:rounded-lg md:px-2"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Đặt lại
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={() => onTempOffsetChange(clampOffset(tempOffset - 0.5))}
              disabled={tempOffset <= -2}
              aria-label="Giảm 0.5 độ C"
              className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl border border-sky-300 bg-white text-sky-800 shadow-xs transition hover:bg-sky-50 active:scale-95 disabled:opacity-40"
            >
              <Minus className="h-5 w-5" />
            </button>

            <input
              type="range"
              min={-2}
              max={2}
              step={0.1}
              value={tempOffset}
              onChange={(e) => onTempOffsetChange(parseFloat(e.target.value))}
              className="mai-slider flex-1 cursor-pointer"
              style={{
                background: 'linear-gradient(to right, #38bdf8 0%, #cbd5e1 50%, #f59e0b 100%)',
                boxShadow: 'inset 0 0 0 1px rgba(15, 23, 42, 0.08)',
              }}
              aria-label="Dự đoán thời tiết sắp tới"
            />

            <button
              type="button"
              onClick={() => onTempOffsetChange(clampOffset(tempOffset + 0.5))}
              disabled={tempOffset >= 2}
              aria-label="Tăng 0.5 độ C"
              className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl border border-amber-300 bg-white text-amber-800 shadow-xs transition hover:bg-amber-50 active:scale-95 disabled:opacity-40"
            >
              <Plus className="h-5 w-5" />
            </button>
          </div>

          <div className="mt-2 flex items-center justify-between text-xs font-medium text-slate-600">
            <span>Rét hơn (-2°C)</span>
            <span className="text-slate-500">Bình thường (0°C)</span>
            <span>Nắng ấm (+2°C)</span>
          </div>
        </div>
      </div>
    </section>
  );
}
