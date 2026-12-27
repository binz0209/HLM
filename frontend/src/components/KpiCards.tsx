import {
  AlertTriangle,
  CalendarCheck2,
  CalendarRange,
  CheckCircle2,
  Flower2,
  MapPin,
  Sparkles,
} from 'lucide-react';
import type { MaiAnalysisResponse } from '../types/mai';

interface KpiCardsProps {
  data: MaiAnalysisResponse;
}

export function KpiCards({ data }: KpiCardsProps) {
  const {
    variety,
    recommendedWindowStart,
    recommendedWindowEnd,
    medianDate,
    originalMedianDate,
    safetyFilterApplied,
    weatherWarning,
    expectedHuskCrackDate,
    varietyName,
  } = data;

  const hasWarning = Boolean(weatherWarning);
  const varietyPaceText =
    variety === 'MaiTa5Canh'
      ? 'Mai Ta nở chậm hơn, nên lặt sớm hơn Mai Hồng Diệp khoảng 5–7 ngày.'
      : 'Mai Hồng Diệp nhạy nắng, bung nụ nhanh hơn Mai Ta.';

  return (
    <section className="space-y-3 md:space-y-0">
      {/* Mobile-first Hero + 2-column summary + stacked cards */}
      <div className="space-y-3 md:hidden">
        {/* Hero Card: Recommended Defoliation Date */}
        <article className="rounded-2xl border-2 border-amber-400 bg-gradient-to-br from-amber-50 via-white to-amber-50/50 p-4 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold uppercase tracking-wide text-amber-900">
              Ngày đẹp nhất nên lặt
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-100 text-amber-800">
              <CalendarCheck2 className="h-5 w-5" />
            </span>
          </div>

          <div className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900 tabular-nums">
            {medianDate.solarFormatted}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <span className="text-lg font-bold text-amber-800">
              {medianDate.lunarFormatted}
            </span>
            <span className="rounded-full bg-amber-600 px-2.5 py-0.5 text-xs font-bold text-white">
              {medianDate.daysBeforeTet} ngày trước Tết
            </span>
          </div>
          {safetyFilterApplied && originalMedianDate && (
            <div className="mt-2.5 inline-flex items-center rounded-lg bg-orange-100 px-2.5 py-1 text-xs font-semibold text-orange-900">
              Đã dời từ {originalMedianDate.solarFormatted} ({originalMedianDate.lunarFormatted})
            </div>
          )}
        </article>

        {/* 2-column quick cards: Safe window & Husk crack */}
        <div className="grid grid-cols-2 gap-3">
          <article className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
            <div className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-slate-700">
              <CalendarRange className="h-4 w-4 shrink-0 text-amber-600" />
              <span className="leading-tight">Khung ngày an toàn</span>
            </div>
            <div className="text-sm font-extrabold leading-snug text-slate-900 tabular-nums">
              {recommendedWindowStart.solarFormatted.slice(0, 5)} – {recommendedWindowEnd.solarFormatted.slice(0, 5)}
            </div>
            <div className="mt-1 text-xs font-medium leading-snug text-amber-800">
              {recommendedWindowStart.lunarFormatted}
              <br />→ {recommendedWindowEnd.lunarFormatted}
            </div>
          </article>

          <article className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
            <div className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-slate-700">
              <Sparkles className="h-4 w-4 shrink-0 text-emerald-600" />
              <span className="leading-tight">Dự kiến bung vỏ trấu</span>
            </div>
            <div className="text-base font-extrabold text-slate-900 tabular-nums">
              {expectedHuskCrackDate.solarFormatted}
            </div>
            <div className="mt-1 text-xs font-semibold text-emerald-800">
              {expectedHuskCrackDate.lunarFormatted}
            </div>
            <div className="mt-1 text-xs text-slate-600">
              {expectedHuskCrackDate.daysBeforeTet} ngày trước Tết
            </div>
          </article>
        </div>

        {/* Weather status card */}
        <article
          className={`rounded-2xl border p-4 shadow-sm ${
            hasWarning
              ? 'border-rose-200 bg-rose-50/70'
              : 'border-emerald-200 bg-emerald-50/70'
          }`}
        >
          <div className="flex items-start gap-2.5">
            <span
              className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                hasWarning ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'
              }`}
            >
              {hasWarning ? <AlertTriangle className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}
            </span>
            <div>
              <div className={`text-sm font-bold ${hasWarning ? 'text-rose-900' : 'text-emerald-900'}`}>
                {hasWarning
                  ? safetyFilterApplied
                    ? 'Đã tự động dời ngày tránh mưa rét'
                    : 'Lưu ý thời tiết khi lặt lá'
                  : 'Thời tiết thuận lợi, nắng ráo'}
              </div>
              <p className={`mt-1 text-sm leading-relaxed ${hasWarning ? 'text-rose-900' : 'text-emerald-900'}`}>
                {hasWarning
                  ? weatherWarning
                  : 'Chưa thấy mưa lớn hay trời trở rét sâu trong 2 tuần tới, rất thuận lợi để lặt lá đón Tết.'}
              </p>
            </div>
          </div>
        </article>

        {/* Bud progress summary card */}
        <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-xs font-bold uppercase tracking-wide text-slate-700">
                Tiến độ phát triển của nụ
              </div>
              <div className="mt-0.5 text-lg font-extrabold text-slate-900 tabular-nums">
                0% → 100% <span className="text-sm font-semibold text-amber-800">nở rộ đúng Tết</span>
              </div>
            </div>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-orange-100 text-orange-700">
              <Flower2 className="h-5 w-5" />
            </span>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-slate-700">{varietyPaceText}</p>
        </article>
      </div>

      {/* Desktop 4-column grid */}
      <div className="hidden gap-4 md:grid md:grid-cols-2 xl:grid-cols-4">
        {/* Card 1 */}
        <article className="relative overflow-hidden rounded-2xl border border-amber-300/80 bg-gradient-to-br from-amber-50 via-white to-amber-50/40 p-5 shadow-sm">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wide text-amber-900">
              Ngày đẹp nhất nên lặt
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-100 text-amber-700">
              <CalendarCheck2 className="h-4 w-4" />
            </span>
          </div>

          <div className="text-2xl font-extrabold tracking-tight text-slate-900 tabular-nums">
            {medianDate.solarFormatted}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-sm font-semibold text-amber-800">
            <span>{medianDate.lunarFormatted}</span>
            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-900">
              {medianDate.daysBeforeTet} ngày trước Tết
            </span>
          </div>

          <div className="mt-3 border-t border-amber-200/60 pt-2.5 text-xs text-slate-700">
            <div className="font-semibold text-slate-800">Khung ngày lặt lá an toàn:</div>
            <div className="mt-0.5 tabular-nums">
              {recommendedWindowStart.solarFormatted} ({recommendedWindowStart.lunarFormatted})
              {' → '}
              {recommendedWindowEnd.solarFormatted} ({recommendedWindowEnd.lunarFormatted})
            </div>
            {safetyFilterApplied && originalMedianDate && (
              <div className="mt-1.5 inline-flex items-center gap-1 rounded-md bg-orange-100 px-2 py-0.5 text-xs font-semibold text-orange-900">
                Đã dời từ {originalMedianDate.solarFormatted} ({originalMedianDate.lunarFormatted})
              </div>
            )}
          </div>
        </article>

        {/* Card 2 */}
        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wide text-slate-700">
              Dự kiến bung vỏ trấu
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
              <Sparkles className="h-4 w-4" />
            </span>
          </div>

          <div className="text-2xl font-extrabold tracking-tight text-slate-900 tabular-nums">
            {expectedHuskCrackDate.solarFormatted}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-sm font-semibold text-emerald-800">
            <span>{expectedHuskCrackDate.lunarFormatted}</span>
            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-bold text-emerald-900">
              {expectedHuskCrackDate.daysBeforeTet} ngày trước Tết
            </span>
          </div>

          <div className="mt-3 border-t border-slate-100 pt-2.5 text-xs leading-relaxed text-slate-700">
            Kiểm tra nụ vào ngày này để kịp hãm hoặc kích cho {varietyName} nở đúng Mùng 1 Tết.
          </div>
        </article>

        {/* Card 3 */}
        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wide text-slate-700">
              Tiến độ phát triển của nụ
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-orange-100 text-orange-700">
              <Flower2 className="h-4 w-4" />
            </span>
          </div>

          <div className="text-2xl font-extrabold tracking-tight text-slate-900 tabular-nums">
            0% → 100%
          </div>
          <div className="mt-1 text-xs font-semibold text-amber-800">
            Nở rộ đúng Tết sau {medianDate.daysBeforeTet} ngày nuôi nụ
          </div>

          <div className="mt-3 space-y-1.5 border-t border-slate-100 pt-2.5 text-xs leading-relaxed text-slate-700">
            <p>{varietyPaceText}</p>
            <div className="flex items-center gap-1.5 text-slate-600">
              <MapPin className="h-3.5 w-3.5 text-amber-600" />
              <span>Theo thời tiết Đà Nẵng</span>
            </div>
          </div>
        </article>

        {/* Card 4 */}
        <article
          className={`rounded-2xl border p-5 shadow-sm ${
            hasWarning
              ? 'border-rose-200 bg-gradient-to-br from-rose-50 via-white to-amber-50/40'
              : 'border-emerald-200 bg-gradient-to-br from-emerald-50/70 via-white to-white'
          }`}
        >
          <div className="mb-2 flex items-center justify-between">
            <span
              className={`text-xs font-bold uppercase tracking-wide ${
                hasWarning ? 'text-rose-900' : 'text-emerald-900'
              }`}
            >
              {hasWarning ? 'Lưu ý thời tiết' : 'Thời tiết thuận lợi'}
            </span>
            <span
              className={`flex h-8 w-8 items-center justify-center rounded-lg ${
                hasWarning ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'
              }`}
            >
              {hasWarning ? <AlertTriangle className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}
            </span>
          </div>

          {hasWarning ? (
            <>
              <div className="text-sm font-bold text-rose-950">
                {safetyFilterApplied ? 'Đã tự động dời ngày tránh mưa rét' : 'Chú ý khi chọn ngày lặt lá'}
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-rose-900">{weatherWarning}</p>
            </>
          ) : (
            <>
              <div className="text-base font-bold text-emerald-950">Nắng ráo, dễ lặt lá</div>
              <p className="mt-1.5 text-xs leading-relaxed text-emerald-900">
                Chưa thấy mưa lớn hay trời trở rét sâu trong 2 tuần tới, rất thuận lợi để lặt lá đón Tết.
              </p>
            </>
          )}
        </article>
      </div>
    </section>
  );
}
