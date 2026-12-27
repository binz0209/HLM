import { AlertTriangle, CheckCircle2, Scale } from 'lucide-react';
import type { MaiAnalysisResponse, MaiComparisonResponse } from '../types/mai';

interface ComparisonTableProps {
  comparison: MaiComparisonResponse;
  onInspectVariety?: (variety: 'MaiTa5Canh' | 'MaiHongDiep') => void;
}

function WarningCell({ item }: { item: MaiAnalysisResponse }) {
  if (item.weatherWarning) {
    return (
      <div className="flex items-start gap-1.5 text-xs text-rose-900">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
        <span>{item.weatherWarning}</span>
      </div>
    );
  }
  return (
    <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
      <CheckCircle2 className="h-3.5 w-3.5" />
      Thuận lợi
    </div>
  );
}

interface MobileVarietyCardProps {
  item: MaiAnalysisResponse;
  accent: 'amber' | 'rose';
  paceTitle: string;
  paceDesc: string;
  onInspect?: () => void;
}

function MobileVarietyCard({ item, accent, paceTitle, paceDesc, onInspect }: MobileVarietyCardProps) {
  const isAmber = accent === 'amber';
  return (
    <article
      className={`rounded-xl border p-4 ${
        isAmber ? 'border-amber-300 bg-amber-50/45' : 'border-rose-200 bg-rose-50/35'
      }`}
    >
      <div className="flex items-center justify-between gap-2 border-b border-slate-200/70 pb-2.5">
        <h4 className={`text-base font-extrabold ${isAmber ? 'text-amber-950' : 'text-rose-950'}`}>
          {item.varietyName}
        </h4>
        <span
          className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
            isAmber ? 'bg-amber-600 text-white' : 'bg-rose-600 text-white'
          }`}
        >
          {item.medianDate.daysBeforeTet} ngày trước Tết
        </span>
      </div>

      <dl className="mt-3 space-y-2.5 text-sm">
        <div className="flex items-baseline justify-between gap-2">
          <dt className="text-slate-600">Ngày đẹp nhất:</dt>
          <dd className="text-right font-extrabold text-slate-900 tabular-nums">
            {item.medianDate.solarFormatted}
            <div className={`text-xs font-bold ${isAmber ? 'text-amber-800' : 'text-rose-800'}`}>
              {item.medianDate.lunarFormatted}
            </div>
          </dd>
        </div>

        <div className="flex items-baseline justify-between gap-2">
          <dt className="text-slate-600">Khung an toàn:</dt>
          <dd className="text-right text-xs font-semibold text-slate-800 tabular-nums">
            {item.recommendedWindowStart.solarFormatted.slice(0, 5)} – {item.recommendedWindowEnd.solarFormatted.slice(0, 5)}
            <div className="text-slate-600">
              {item.recommendedWindowStart.lunarFormatted} → {item.recommendedWindowEnd.lunarFormatted}
            </div>
          </dd>
        </div>

        <div className="flex items-baseline justify-between gap-2">
          <dt className="text-slate-600">Bung vỏ trấu:</dt>
          <dd className="text-right text-xs font-bold text-slate-900 tabular-nums">
            {item.expectedHuskCrackDate.solarFormatted}
            <div className="font-semibold text-emerald-800">
              {item.expectedHuskCrackDate.lunarFormatted}
            </div>
          </dd>
        </div>

        <div className="rounded-lg border border-slate-200/80 bg-white/80 p-2.5">
          <div className="text-xs font-bold text-slate-900">{paceTitle}</div>
          <div className="mt-0.5 text-xs text-slate-600">{paceDesc}</div>
        </div>

        <div className="pt-0.5">
          <WarningCell item={item} />
        </div>
      </dl>

      {onInspect && (
        <button
          type="button"
          onClick={onInspect}
          className={`mt-3 min-h-[44px] w-full rounded-xl text-sm font-bold transition active:scale-[0.99] ${
            isAmber
              ? 'border border-amber-300 bg-white text-amber-900 hover:bg-amber-100'
              : 'border border-rose-300 bg-white text-rose-900 hover:bg-rose-100'
          }`}
        >
          Xem biểu đồ {item.varietyName}
        </button>
      )}
    </article>
  );
}

export function ComparisonTable({ comparison, onInspectVariety }: ComparisonTableProps) {
  const { maiTa5Canh, maiHongDiep, tetInfo } = comparison;
  const diffDays = maiTa5Canh.medianDate.daysBeforeTet - maiHongDiep.medianDate.daysBeforeTet;
  const diffText =
    diffDays === 0
      ? 'Cùng ngày'
      : diffDays > 0
        ? `Mai Ta lặt sớm hơn ${diffDays} ngày`
        : `Mai Hồng Diệp lặt sớm hơn ${Math.abs(diffDays)} ngày`;

  return (
    <section className="overflow-hidden rounded-2xl border border-amber-200/80 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-gradient-to-r from-amber-50/80 to-white px-4 py-3.5 sm:px-5 sm:py-4">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
            <Scale className="h-4.5 w-4.5" />
          </span>
          <div>
            <h3 className="text-base font-bold text-slate-900 sm:text-sm">
              So sánh song song: Mai Ta (5 cánh) vs Mai Hồng Diệp
            </h3>
            <p className="text-xs text-slate-600">
              Tết {tetInfo.displayLabel} ·{' '}
              <span className="font-bold text-amber-800">{diffText}</span>
            </p>
          </div>
        </div>
      </div>

      {/* Mobile stacked comparison cards (< md) */}
      <div className="block space-y-3 p-3.5 md:hidden">
        <MobileVarietyCard
          item={maiTa5Canh}
          accent="amber"
          paceTitle={`Nở chậm hơn, cần lặt sớm hơn ~${Math.max(1, Math.abs(diffDays))} ngày`}
          paceDesc="Hợp với nhà vườn muốn chủ động thời gian đón Tết"
          onInspect={onInspectVariety ? () => onInspectVariety('MaiTa5Canh') : undefined}
        />
        <MobileVarietyCard
          item={maiHongDiep}
          accent="rose"
          paceTitle="Nhạy nắng, bung nụ nhanh hơn"
          paceDesc="Dễ nở rộ khi gặp đợt nắng ấm sát Tết"
          onInspect={onInspectVariety ? () => onInspectVariety('MaiHongDiep') : undefined}
        />
      </div>

      {/* Desktop table (md+) */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full min-w-[640px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-bold uppercase tracking-wide text-slate-700">
              <th className="px-5 py-3">Chỉ tiêu</th>
              <th className="px-5 py-3 text-amber-950">
                Mai Ta (5 cánh)
                {onInspectVariety && (
                  <button
                    type="button"
                    onClick={() => onInspectVariety('MaiTa5Canh')}
                    className="ml-2 rounded-md bg-amber-100 px-2 py-0.5 text-xs font-semibold normal-case text-amber-900 hover:bg-amber-200"
                  >
                    Xem biểu đồ
                  </button>
                )}
              </th>
              <th className="px-5 py-3 text-rose-950">
                Mai Hồng Diệp
                {onInspectVariety && (
                  <button
                    type="button"
                    onClick={() => onInspectVariety('MaiHongDiep')}
                    className="ml-2 rounded-md bg-rose-100 px-2 py-0.5 text-xs font-semibold normal-case text-rose-900 hover:bg-rose-200"
                  >
                    Xem biểu đồ
                  </button>
                )}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-slate-900">
            <tr>
              <td className="px-5 py-3.5 font-semibold text-slate-700">Ngày đẹp nhất nên lặt</td>
              <td className="px-5 py-3.5 tabular-nums">
                <div className="font-bold text-slate-900">{maiTa5Canh.medianDate.solarFormatted}</div>
                <div className="text-xs font-semibold text-amber-800">{maiTa5Canh.medianDate.lunarFormatted}</div>
              </td>
              <td className="px-5 py-3.5 tabular-nums">
                <div className="font-bold text-slate-900">{maiHongDiep.medianDate.solarFormatted}</div>
                <div className="text-xs font-semibold text-rose-800">{maiHongDiep.medianDate.lunarFormatted}</div>
              </td>
            </tr>
            <tr>
              <td className="px-5 py-3.5 font-semibold text-slate-700">Số ngày trước Tết</td>
              <td className="px-5 py-3.5 font-bold tabular-nums text-amber-900">
                {maiTa5Canh.medianDate.daysBeforeTet} ngày
              </td>
              <td className="px-5 py-3.5 font-bold tabular-nums text-rose-900">
                {maiHongDiep.medianDate.daysBeforeTet} ngày
              </td>
            </tr>
            <tr>
              <td className="px-5 py-3.5 font-semibold text-slate-700">Khung ngày lặt lá an toàn</td>
              <td className="px-5 py-3.5 text-xs tabular-nums">
                {maiTa5Canh.recommendedWindowStart.solarFormatted} ({maiTa5Canh.recommendedWindowStart.lunarFormatted})
                {' → '}
                {maiTa5Canh.recommendedWindowEnd.solarFormatted} ({maiTa5Canh.recommendedWindowEnd.lunarFormatted})
              </td>
              <td className="px-5 py-3.5 text-xs tabular-nums">
                {maiHongDiep.recommendedWindowStart.solarFormatted} ({maiHongDiep.recommendedWindowStart.lunarFormatted})
                {' → '}
                {maiHongDiep.recommendedWindowEnd.solarFormatted} ({maiHongDiep.recommendedWindowEnd.lunarFormatted})
              </td>
            </tr>
            <tr>
              <td className="px-5 py-3.5 font-semibold text-slate-700">Tốc độ nở</td>
              <td className="px-5 py-3.5 text-xs">
                <span className="font-semibold text-amber-950">
                  Nở chậm hơn, cần lặt sớm hơn ~{Math.max(1, Math.abs(diffDays))} ngày
                </span>
                <div className="mt-0.5 text-slate-600">Hợp với nhà vườn muốn chủ động thời gian đón Tết</div>
              </td>
              <td className="px-5 py-3.5 text-xs">
                <span className="font-semibold text-rose-950">
                  Nhạy nắng, bung nụ nhanh hơn
                </span>
                <div className="mt-0.5 text-slate-600">Dễ nở rộ khi gặp đợt nắng ấm sát Tết</div>
              </td>
            </tr>
            <tr>
              <td className="px-5 py-3.5 font-semibold text-slate-700">Dự kiến bung vỏ trấu</td>
              <td className="px-5 py-3.5 tabular-nums">
                <div className="font-semibold text-slate-900">
                  {maiTa5Canh.expectedHuskCrackDate.solarFormatted}
                </div>
                <div className="text-xs font-medium text-emerald-800">
                  {maiTa5Canh.expectedHuskCrackDate.lunarFormatted} ({maiTa5Canh.expectedHuskCrackDate.daysBeforeTet} ng trước Tết)
                </div>
              </td>
              <td className="px-5 py-3.5 tabular-nums">
                <div className="font-semibold text-slate-900">
                  {maiHongDiep.expectedHuskCrackDate.solarFormatted}
                </div>
                <div className="text-xs font-medium text-emerald-800">
                  {maiHongDiep.expectedHuskCrackDate.lunarFormatted} ({maiHongDiep.expectedHuskCrackDate.daysBeforeTet} ng trước Tết)
                </div>
              </td>
            </tr>
            <tr>
              <td className="px-5 py-3.5 font-semibold text-slate-700">Cảnh báo thời tiết</td>
              <td className="px-5 py-3.5">
                <WarningCell item={maiTa5Canh} />
              </td>
              <td className="px-5 py-3.5">
                <WarningCell item={maiHongDiep} />
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  );
}
