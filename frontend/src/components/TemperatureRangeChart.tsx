import {
  Area,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Thermometer } from 'lucide-react';
import type { MaiAnalysisResponse, TimelineDayDto } from '../types/mai';

interface TemperatureRangeChartProps {
  data: MaiAnalysisResponse;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: TimelineDayDto }>;
}

function TempTooltip({ active, payload }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }

  const d = payload[0].payload;
  const sourceBadge =
    d.source === 'Observed'
      ? { label: 'Quan trắc thực tế', cls: 'bg-emerald-100 text-emerald-800' }
      : d.source === 'Forecast'
        ? { label: 'Dự báo 14 ngày', cls: 'bg-amber-100 text-amber-800' }
        : { label: 'Trung bình 10 năm', cls: 'bg-slate-100 text-slate-700' };

  return (
    <div className="min-w-[220px] rounded-xl border border-slate-200 bg-white/95 p-3 text-xs shadow-lg backdrop-blur">
      <div className="mb-1.5 flex items-center justify-between gap-2 border-b border-slate-100 pb-1.5">
        <div>
          <div className="font-bold text-slate-900">{d.date.split('-').reverse().join('/')}</div>
          <div className="text-[11px] font-medium text-amber-700">{d.lunarLabel}</div>
        </div>
        <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${sourceBadge.cls}`}>
          {d.source === 'Historical' ? 'Kinh nghiệm 10 năm' : sourceBadge.label}
        </span>
      </div>
      <div className="space-y-1 tabular-nums">
        <div className="flex justify-between gap-3">
          <span className="text-slate-500">Cao nhất ban ngày:</span>
          <span className="font-semibold text-orange-600">{d.tMax.toFixed(1)}°C</span>
        </div>
        <div className="flex justify-between gap-3">
          <span className="text-slate-500">Trung bình trong ngày:</span>
          <span className="font-bold text-amber-800">{d.tempAvg.toFixed(1)}°C</span>
        </div>
        <div className="flex justify-between gap-3">
          <span className="text-slate-500">Thấp nhất ban đêm:</span>
          <span className="font-semibold text-sky-600">{d.tMin.toFixed(1)}°C</span>
        </div>
        <div className="flex justify-between gap-3 border-t border-slate-100 pt-1">
          <span className="text-slate-500">Chênh lệch ngày – đêm:</span>
          <span className="font-bold text-slate-800">{d.diurnalAmplitude.toFixed(1)}°C</span>
        </div>
      </div>
    </div>
  );
}

export function TemperatureRangeChart({ data }: TemperatureRangeChartProps) {
  const { dailyTimeline, medianDate, expectedHuskCrackDate, varietyName } = data;

  const defolLabel = dailyTimeline.find((d) => d.date === medianDate.solarDate)?.label;
  const huskLabel = dailyTimeline.find((d) => d.date === expectedHuskCrackDate.solarDate)?.label;

  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-orange-100 text-orange-700">
            <Thermometer className="h-4 w-4" />
          </span>
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Nhiệt độ ngày &amp; đêm — {varietyName}
            </h3>
            <p className="text-xs text-slate-500">
              Khoảng nhiệt từ thấp nhất ban đêm đến cao nhất ban ngày và mốc trời rét 17°C
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
          {defolLabel && (
            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-amber-800">
              Lặt lá: {defolLabel}
            </span>
          )}
          {huskLabel && (
            <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-emerald-800">
              Bung vỏ trấu: {huskLabel}
            </span>
          )}
        </div>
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
            <span>Bung trấu: {huskLabel}</span>
          </span>
        )}
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block w-5 border-t-2 border-dashed border-sky-600" />
          <span>Trời rét: 17°C</span>
        </span>
      </div>

      <div className="h-[240px] w-full sm:h-[260px] md:h-[290px]">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={dailyTimeline}
            syncId="mai-daily"
            margin={{ top: 12, right: 14, left: -10, bottom: 4 }}
          >
            <defs>
              <linearGradient id="tempRangeGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#fb923c" stopOpacity={0.38} />
                <stop offset="95%" stopColor="#fed7aa" stopOpacity={0.18} />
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
              width={40}
              domain={[12, 'auto']}
              tick={{ fontSize: 11, fill: '#475569' }}
              tickLine={false}
              axisLine={false}
              unit="°"
            />
            <Tooltip
              content={<TempTooltip />}
              allowEscapeViewBox={{ x: false, y: false }}
              wrapperStyle={{ zIndex: 30, maxWidth: 'calc(100vw - 32px)' }}
            />
            <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px', display: 'flex', flexWrap: 'wrap', justifyContent: 'center' }} />

            <Area
              type="monotone"
              dataKey="tempRange"
              name="Khoảng nhiệt ngày – đêm"
              fill="url(#tempRangeGrad)"
              stroke="#fb923c"
              strokeWidth={1.2}
              isAnimationActive={false}
            />
            <Line
              type="monotone"
              dataKey="tempAvg"
              name="Nhiệt độ trung bình (°C)"
              stroke="#c2410c"
              strokeWidth={2.4}
              dot={false}
              activeDot={{ r: 4 }}
            />

            <ReferenceLine
              y={17}
              stroke="#0284c7"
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
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </article>
  );
}
