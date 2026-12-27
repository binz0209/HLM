import { useMemo } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { TrendingUp } from 'lucide-react';
import type { MaiAnalysisResponse, TimelineDayDto } from '../types/mai';

interface EtuProgressChartProps {
  data: MaiAnalysisResponse;
}

interface ProgressTimelinePoint extends TimelineDayDto {
  progressPercent: number | null;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: ProgressTimelinePoint }>;
  huskCrackPct: number;
}

function ProgressTooltip({ active, payload, huskCrackPct }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }

  const d = payload[0].payload;
  const statusLabel =
    d.progressPercent === null
      ? 'Chưa lặt lá'
      : d.progressPercent >= 100
        ? 'Nở rộ đón Tết'
        : d.progressPercent >= huskCrackPct
          ? 'Bung vỏ trấu, chuẩn bị nở'
          : 'Đang nuôi nụ';

  return (
    <div className="min-w-[215px] rounded-xl border border-slate-200 bg-white/95 p-3 text-xs shadow-lg backdrop-blur">
      <div className="mb-1.5 border-b border-slate-100 pb-1.5">
        <div className="font-bold text-slate-900">{d.date.split('-').reverse().join('/')}</div>
        <div className="text-[11px] font-medium text-amber-700">{d.lunarLabel}</div>
      </div>
      <div className="space-y-1 tabular-nums">
        <div className="flex justify-between gap-3">
          <span className="text-slate-500">Tiến độ nụ hoa:</span>
          <span className="font-bold text-emerald-700">
            {d.progressPercent !== null ? `${d.progressPercent}%` : '—'}
          </span>
        </div>
        <div className="flex justify-between gap-3 border-t border-slate-100 pt-1">
          <span className="text-slate-500">Giai đoạn:</span>
          <span className="font-semibold text-slate-800">{statusLabel}</span>
        </div>
      </div>
    </div>
  );
}

export function EtuProgressChart({ data }: EtuProgressChartProps) {
  const { dailyTimeline, medianDate, expectedHuskCrackDate, tetInfo, requiredEtu, huskCrackRatio } = data;

  const huskCrackPct = Math.round(huskCrackRatio * 100);

  const chartData = useMemo<ProgressTimelinePoint[]>(
    () =>
      dailyTimeline.map((d) => ({
        ...d,
        progressPercent:
          d.cumulativeEtu === null || requiredEtu <= 0
            ? null
            : Math.min(100, Math.round((d.cumulativeEtu / requiredEtu) * 100)),
      })),
    [dailyTimeline, requiredEtu]
  );

  const defolLabel = dailyTimeline.find((d) => d.date === medianDate.solarDate)?.label;
  const huskLabel = dailyTimeline.find((d) => d.date === expectedHuskCrackDate.solarDate)?.label;
  const tetLabel = dailyTimeline.find((d) => d.date === tetInfo.solarDate)?.label;

  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
            <TrendingUp className="h-4 w-4" />
          </span>
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Tiến độ phát triển của nụ (0% → 100% nở rộ)
            </h3>
            <p className="text-xs text-slate-500">
              Theo dõi nụ lớn dần từ ngày lặt lá (0%) đến lúc bung vỏ trấu và nở rộ đúng Mùng 1 Tết (100%)
            </p>
          </div>
        </div>
        <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-bold text-amber-800">
          Bung vỏ trấu: ~{huskCrackPct}% tiến độ
        </span>
      </div>

      {/* Clean milestone & threshold legend strip — zero inline collisions */}
      <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs font-semibold text-slate-700">
        {defolLabel && (
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block w-5 border-t-2 border-dashed border-amber-600" />
            <span>Lặt lá: {defolLabel}</span>
          </span>
        )}
        {huskLabel && (
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block w-5 border-t-2 border-dashed border-emerald-600" />
            <span>Bung trấu: {huskLabel} (~{huskCrackPct}%)</span>
          </span>
        )}
        {tetLabel && (
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block w-5 border-t-2 border-rose-600" />
            <span>Mùng 1: {tetLabel} (100%)</span>
          </span>
        )}
      </div>

      <div className="h-[240px] w-full sm:h-[260px] md:h-[290px]">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={chartData}
            syncId="mai-daily"
            margin={{ top: 12, right: 16, left: -10, bottom: 4 }}
          >
            <defs>
              <linearGradient id="etuProgressGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#10b981" stopOpacity={0.38} />
                <stop offset="95%" stopColor="#d1fae5" stopOpacity={0.05} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
            <XAxis
              dataKey="label"
              tick={{ fontSize: 11, fill: '#475569' }}
              tickLine={false}
              minTickGap={32}
            />
            <YAxis
              width={44}
              domain={[0, 105]}
              ticks={[0, 25, 50, 75, 100]}
              tick={{ fontSize: 11, fill: '#475569' }}
              tickLine={false}
              axisLine={false}
              unit="%"
            />
            <Tooltip
              content={<ProgressTooltip huskCrackPct={huskCrackPct} />}
              allowEscapeViewBox={{ x: false, y: false }}
              wrapperStyle={{ zIndex: 30, maxWidth: 'calc(100vw - 32px)' }}
            />

            <Area
              type="monotone"
              dataKey="progressPercent"
              name="Tiến độ phát triển của nụ"
              stroke="#059669"
              strokeWidth={2.5}
              fill="url(#etuProgressGrad)"
              connectNulls={false}
              dot={false}
              activeDot={{ r: 4 }}
            />

            <ReferenceLine
              y={huskCrackPct}
              stroke="#d97706"
              strokeWidth={1.5}
              strokeDasharray="4 4"
            />
            <ReferenceLine
              y={100}
              stroke="#047857"
              strokeWidth={1.5}
              strokeDasharray="4 4"
            />

            {defolLabel && (
              <ReferenceLine
                x={defolLabel}
                stroke="#d97706"
                strokeWidth={2}
                strokeDasharray="4 2"
              />
            )}
            {huskLabel && (
              <ReferenceLine
                x={huskLabel}
                stroke="#059669"
                strokeWidth={2}
                strokeDasharray="4 2"
              />
            )}
            {tetLabel && (
              <ReferenceLine
                x={tetLabel}
                stroke="#e11d48"
                strokeWidth={2}
              />
            )}
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </article>
  );
}
