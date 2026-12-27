import { CalendarClock, CloudRain, Info, Sun, Thermometer } from 'lucide-react';
import type { WeatherSummaryPhase } from '../types/mai';

interface WeatherSummaryTableProps {
  phases: WeatherSummaryPhase[];
}

function getConditionBadgeClass(summary: string): string {
  const lower = summary.toLowerCase();
  if (lower.includes('mưa lạnh') || lower.includes('rét') || lower.includes('mưa vừa')) {
    return 'border-sky-200 bg-sky-50 text-sky-900';
  }
  if (lower.includes('nắng ấm')) {
    return 'border-amber-200 bg-amber-50 text-amber-900';
  }
  return 'border-slate-300 bg-slate-100 text-slate-800';
}

export function WeatherSummaryTable({ phases }: WeatherSummaryTableProps) {
  if (phases.length === 0) {
    return null;
  }

  return (
    <section className="space-y-3">
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center gap-2.5 border-b border-slate-100 px-4 py-3.5 sm:px-5 sm:py-4">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-100 text-sky-700">
            <CalendarClock className="h-4.5 w-4.5" />
          </span>
          <div>
            <h3 className="text-base font-bold text-slate-900 sm:text-sm">
              Tóm tắt thời tiết từ nay tới Tết
            </h3>
            <p className="text-xs text-slate-600">
              Xem nhanh từng đợt 7 ngày để chủ động ngày lặt lá và che chắn mưa gió
            </p>
          </div>
        </div>

        {/* Mobile stacked cards (< md) — zero horizontal scrolling */}
        <div className="block space-y-3 p-3.5 md:hidden">
          {phases.map((phase) => {
            const isDefolRow = phase.containsDefoliationDate;
            const isForecast = phase.dataBasis === 'Dự báo thực tế';

            return (
              <article
                key={phase.periodLabel}
                className={`rounded-xl border p-3.5 ${
                  isDefolRow
                    ? 'border-amber-400 bg-amber-50/75 ring-1 ring-amber-300/60'
                    : 'border-slate-200 bg-stone-50/50'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-base font-extrabold text-slate-900 tabular-nums">
                      {phase.periodLabel}
                    </div>
                    <div className="text-xs font-semibold text-amber-800 tabular-nums">
                      {phase.lunarRange}
                    </div>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      isForecast
                        ? 'bg-emerald-100 text-emerald-900'
                        : 'bg-slate-200/80 text-slate-700'
                    }`}
                  >
                    {phase.dataBasis}
                  </span>
                </div>

                {(isDefolRow || phase.containsHuskCrackDate) && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {isDefolRow && (
                      <span className="inline-flex items-center rounded-md bg-amber-600 px-2.5 py-0.5 text-xs font-bold text-white">
                        Ngày đẹp nhất nên lặt
                      </span>
                    )}
                    {phase.containsHuskCrackDate && (
                      <span className="inline-flex items-center rounded-md bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-900">
                        Dự kiến bung vỏ trấu
                      </span>
                    )}
                  </div>
                )}

                <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold text-slate-800 tabular-nums">
                  <span className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 border border-slate-200">
                    <Thermometer className="h-3.5 w-3.5 text-orange-600" />
                    {Math.round(phase.tempMin)}°C – {Math.round(phase.tempMax)}°C
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 border border-slate-200">
                    <CloudRain className="h-3.5 w-3.5 text-sky-600" />
                    {phase.rainyDays} ngày mưa
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 border border-slate-200">
                    <Sun className="h-3.5 w-3.5 text-amber-600" />
                    {phase.avgSunshineHours.toFixed(1)}h nắng/ngày
                  </span>
                </div>

                <div className="mt-2.5">
                  <span
                    className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-bold ${getConditionBadgeClass(phase.conditionSummary)}`}
                  >
                    {phase.conditionSummary}
                  </span>
                </div>
              </article>
            );
          })}
        </div>

        {/* Desktop table (md+) */}
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full min-w-[680px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-bold uppercase tracking-wide text-slate-700">
                <th className="px-5 py-3">Giai đoạn (Dương lịch / Âm lịch)</th>
                <th className="px-4 py-3">Nhiệt độ (Thấp – Cao)</th>
                <th className="px-4 py-3">Ngày mưa / Nắng TB</th>
                <th className="px-4 py-3">Tình trạng chung</th>
                <th className="px-5 py-3 text-right">Nguồn số liệu</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-900">
              {phases.map((phase) => {
                const isDefolRow = phase.containsDefoliationDate;
                const isForecast = phase.dataBasis === 'Dự báo thực tế';

                return (
                  <tr
                    key={phase.periodLabel}
                    className={
                      isDefolRow
                        ? 'bg-amber-50/75 transition-colors hover:bg-amber-50'
                        : 'transition-colors hover:bg-slate-50/70'
                    }
                  >
                    <td
                      className={`px-5 py-3.5 ${
                        isDefolRow ? 'border-l-4 border-l-amber-500 pl-4' : ''
                      }`}
                    >
                      <div className="font-bold text-slate-900 tabular-nums">
                        {phase.periodLabel}
                      </div>
                      <div className="text-xs font-semibold text-amber-800 tabular-nums">
                        {phase.lunarRange}
                      </div>
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        {isDefolRow && (
                          <span className="inline-flex items-center rounded-md bg-amber-600 px-2 py-0.5 text-xs font-bold text-white">
                            Ngày đẹp nhất nên lặt
                          </span>
                        )}
                        {phase.containsHuskCrackDate && (
                          <span className="inline-flex items-center rounded-md bg-emerald-100 px-2 py-0.5 text-xs font-bold text-emerald-900">
                            Dự kiến bung vỏ trấu
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="px-4 py-3.5 font-semibold tabular-nums text-slate-900">
                      {Math.round(phase.tempMin)}°C – {Math.round(phase.tempMax)}°C
                    </td>

                    <td className="px-4 py-3.5 text-xs font-medium tabular-nums text-slate-700">
                      <div className="flex items-center gap-1.5">
                        <CloudRain className="h-3.5 w-3.5 text-sky-600" />
                        <span>{phase.rainyDays} ngày mưa</span>
                      </div>
                      <div className="mt-1 flex items-center gap-1.5">
                        <Sun className="h-3.5 w-3.5 text-amber-600" />
                        <span>{phase.avgSunshineHours.toFixed(1)} giờ nắng/ngày</span>
                      </div>
                    </td>

                    <td className="px-4 py-3.5">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold ${getConditionBadgeClass(phase.conditionSummary)}`}
                      >
                        {phase.conditionSummary}
                      </span>
                    </td>

                    <td className="px-5 py-3.5 text-right">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          isForecast
                            ? 'bg-emerald-50 text-emerald-800'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {phase.dataBasis}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Clear accuracy disclaimer (minimum text-sm for outdoor readability) */}
      <div className="flex items-start gap-2.5 rounded-2xl border border-amber-300/80 bg-amber-50/70 px-4 py-3.5 text-sm leading-relaxed text-slate-800">
        <Info className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
        <p>
          <span className="font-bold text-slate-900">Lưu ý:</span> Kết quả được tính toán dựa trên
          dữ liệu thời tiết hiện tại và xu hướng nhiều năm tại Đà Nẵng, chỉ mang tính chất tham khảo
          và không đảm bảo chính xác tuyệt đối. Thời tiết có thể thay đổi bất ngờ, nhà vườn nên kết
          hợp quan sát thực tế nụ mai trên cây để điều chỉnh kịp thời.
        </p>
      </div>
    </section>
  );
}
