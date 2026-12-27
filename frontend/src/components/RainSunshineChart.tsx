import {
  Area,
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CloudRain } from 'lucide-react';
import type { MaiAnalysisResponse, TimelineDayDto } from '../types/mai';

interface RainSunshineChartProps {
  data: MaiAnalysisResponse;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: TimelineDayDto }>;
}

function RainSunTooltip({ active, payload }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }

  const d = payload[0].payload;
  const heavyRain = d.precipitation >= 15;

  return (
    <div className="min-w-[215px] rounded-xl border border-slate-200 bg-white/95 p-3 text-xs shadow-lg backdrop-blur">
      <div className="mb-1.5 flex items-center justify-between gap-2 border-b border-slate-100 pb-1.5">
        <div>
          <div className="font-bold text-slate-900">{d.date.split('-').reverse().join('/')}</div>
          <div className="text-[11px] font-medium text-amber-700">{d.lunarLabel}</div>
        </div>
        {heavyRain && (
          <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700">
            Mưa lớn
          </span>
        )}
      </div>
      <div className="space-y-1 tabular-nums">
        <div className="flex justify-between">
          <span className="text-slate-500">Lượng mưa:</span>
          <span className={`font-bold ${heavyRain ? 'text-rose-600' : 'text-sky-600'}`}>
            {d.precipitation.toFixed(1)} mm
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-500">Số giờ nắng:</span>
          <span className="font-bold text-amber-600">{d.sunshineHours.toFixed(1)} giờ</span>
        </div>
        <div className="flex justify-between border-t border-slate-100 pt-1">
          <span className="text-slate-500">Nguồn dữ liệu:</span>
          <span className="font-medium text-slate-700">
            {d.source === 'Observed'
              ? 'Quan trắc thực tế'
              : d.source === 'Forecast'
                ? 'Dự báo 14 ngày'
                : 'Kinh nghiệm 10 năm'}
          </span>
        </div>
      </div>
    </div>
  );
}

export function RainSunshineChart({ data }: RainSunshineChartProps) {
  const { dailyTimeline, medianDate } = data;
  const defolLabel = dailyTimeline.find((d) => d.date === medianDate.solarDate)?.label;

  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-100 text-sky-700">
            <CloudRain className="h-4 w-4" />
          </span>
          <div>
            <h3 className="text-sm font-bold text-slate-900">Lượng mưa &amp; Số giờ nắng hằng ngày</h3>
            <p className="text-xs text-slate-500">
              Cột xanh: lượng mưa (mm) với ngưỡng mưa lớn 15mm · Vùng vàng: số giờ nắng (giờ)
            </p>
          </div>
        </div>
      </div>

      {/* Clean milestone & threshold legend strip — zero inline collisions */}
      <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs font-semibold text-slate-700">
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block w-5 border-t-2 border-dashed border-rose-600" />
          <span>Mưa lớn: 15mm</span>
        </span>
        {defolLabel && (
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block w-5 border-t-2 border-dashed border-amber-600" />
            <span>Lặt lá: {defolLabel}</span>
          </span>
        )}
      </div>

      <div className="h-[240px] w-full sm:h-[260px] md:h-[290px]">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={dailyTimeline}
            syncId="mai-daily"
            margin={{ top: 12, right: 8, left: -10, bottom: 4 }}
          >
            <defs>
              <linearGradient id="sunshineGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.32} />
                <stop offset="95%" stopColor="#fef3c7" stopOpacity={0.05} />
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
              yAxisId="rain"
              width={40}
              tick={{ fontSize: 11, fill: '#0284c7' }}
              tickLine={false}
              axisLine={false}
              unit="mm"
            />
            <YAxis
              yAxisId="sun"
              orientation="right"
              width={32}
              domain={[0, 12]}
              tick={{ fontSize: 11, fill: '#b45309' }}
              tickLine={false}
              axisLine={false}
              unit="h"
            />
            <Tooltip
              content={<RainSunTooltip />}
              allowEscapeViewBox={{ x: false, y: false }}
              wrapperStyle={{ zIndex: 30, maxWidth: 'calc(100vw - 32px)' }}
            />
            <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px', display: 'flex', flexWrap: 'wrap', justifyContent: 'center' }} />

            <Bar
              yAxisId="rain"
              dataKey="precipitation"
              name="Lượng mưa (mm)"
              fill="#38bdf8"
              radius={[3, 3, 0, 0]}
              barSize={10}
            />
            <Area
              yAxisId="sun"
              type="monotone"
              dataKey="sunshineHours"
              name="Số giờ nắng (h)"
              stroke="#d97706"
              strokeWidth={2}
              fill="url(#sunshineGrad)"
              dot={false}
              activeDot={{ r: 4 }}
            />

            <ReferenceLine
              yAxisId="rain"
              y={15}
              stroke="#e11d48"
              strokeWidth={1.6}
              strokeDasharray="5 4"
            />

            {defolLabel && (
              <ReferenceLine
                yAxisId="rain"
                x={defolLabel}
                stroke="#d97706"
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
