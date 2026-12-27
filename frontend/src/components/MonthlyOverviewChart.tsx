import { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CalendarRange } from 'lucide-react';
import type { MaiAnalysisResponse, MonthlySummaryDto } from '../types/mai';

type MonthlyMetric = 'temp' | 'rain' | 'sun';

interface MonthlyOverviewChartProps {
  data: MaiAnalysisResponse;
}

const METRIC_META: Record<
  MonthlyMetric,
  {
    label: string;
    unit: string;
    currentKey: keyof MonthlySummaryDto;
    historicalKey: keyof MonthlySummaryDto;
    currentColor: string;
    historicalColor: string;
    description: string;
  }
> = {
  temp: {
    label: 'Nhiệt độ TB',
    unit: '°C',
    currentKey: 'currentAvgTemp',
    historicalKey: 'historicalAvgTemp',
    currentColor: '#ea580c',
    historicalColor: '#fdba74',
    description: 'So sánh nhiệt độ trung bình tháng giữa mùa Tết này và mọi năm tại Đà Nẵng.',
  },
  rain: {
    label: 'Tổng mưa (mm)',
    unit: 'mm',
    currentKey: 'currentTotalRainMm',
    historicalKey: 'historicalTotalRainMm',
    currentColor: '#0284c7',
    historicalColor: '#bae6fd',
    description: 'So sánh tổng lượng mưa tháng giữa mùa Tết này và mọi năm tại Đà Nẵng.',
  },
  sun: {
    label: 'Giờ nắng TB',
    unit: 'h/ngày',
    currentKey: 'currentAvgSunshineHours',
    historicalKey: 'historicalAvgSunshineHours',
    currentColor: '#d97706',
    historicalColor: '#fde68a',
    description: 'So sánh số giờ nắng trung bình mỗi ngày trong tháng giữa mùa Tết này và mọi năm.',
  },
};

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: MonthlySummaryDto }>;
  metric: MonthlyMetric;
}

function MonthlyTooltip({ active, payload, metric }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }

  const row = payload[0].payload;
  const meta = METRIC_META[metric];
  const currentVal = Number(row[meta.currentKey]);
  const histVal = Number(row[meta.historicalKey]);
  const diff = currentVal - histVal;
  const diffText = `${diff > 0 ? '+' : ''}${diff.toFixed(1)} ${meta.unit}`;

  return (
    <div className="min-w-[220px] rounded-xl border border-slate-200 bg-white/95 p-3 text-xs shadow-lg backdrop-blur">
      <div className="mb-1.5 border-b border-slate-100 pb-1 font-bold text-slate-900">
        {row.monthLabel} — {meta.label}
      </div>
      <div className="space-y-1 tabular-nums">
        <div className="flex justify-between gap-3">
          <span className="text-slate-500">Mùa Tết này:</span>
          <span className="font-bold text-slate-900">
            {currentVal.toFixed(1)} {meta.unit}
          </span>
        </div>
        <div className="flex justify-between gap-3">
          <span className="text-slate-500">Mọi năm (10 năm):</span>
          <span className="font-semibold text-slate-600">
            {histVal.toFixed(1)} {meta.unit}
          </span>
        </div>
        <div className="flex justify-between gap-3 border-t border-slate-100 pt-1">
          <span className="text-slate-500">Chênh lệch:</span>
          <span className={`font-bold ${diff > 0 ? 'text-amber-700' : diff < 0 ? 'text-sky-700' : 'text-slate-600'}`}>
            {diffText}
          </span>
        </div>
      </div>
    </div>
  );
}

export function MonthlyOverviewChart({ data }: MonthlyOverviewChartProps) {
  const [metric, setMetric] = useState<MonthlyMetric>('temp');
  const meta = METRIC_META[metric];

  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-100 text-amber-700">
            <CalendarRange className="h-4 w-4" />
          </span>
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Tổng quan thời tiết theo tháng (Tháng 11 – Tháng 2)
            </h3>
            <p className="text-xs text-slate-500">{meta.description}</p>
          </div>
        </div>

        <div className="grid w-full grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1 sm:inline-flex sm:w-auto">
          {(['temp', 'rain', 'sun'] as MonthlyMetric[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setMetric(key)}
              className={`min-h-[44px] rounded-lg px-2 py-1.5 text-xs font-bold transition sm:min-h-[36px] sm:px-3 ${
                metric === key
                  ? 'bg-white text-amber-900 shadow-xs'
                  : 'text-slate-700 hover:text-slate-900'
              }`}
            >
              {METRIC_META[key].label}
            </button>
          ))}
        </div>
      </div>

      <div className="h-[250px] w-full sm:h-[280px] md:h-[320px]">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data.monthlySummaries} margin={{ top: 12, right: 14, left: -10, bottom: 4 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
            <XAxis dataKey="monthLabel" tick={{ fontSize: 11, fill: '#475569' }} tickLine={false} />
            <YAxis
              width={44}
              tick={{ fontSize: 11, fill: '#475569' }}
              tickLine={false}
              axisLine={false}
              unit={metric === 'sun' ? 'h' : meta.unit}
            />
            <Tooltip
              content={<MonthlyTooltip metric={metric} />}
              cursor={{ fill: 'rgba(148, 163, 184, 0.12)' }}
              allowEscapeViewBox={{ x: false, y: false }}
              wrapperStyle={{ zIndex: 30, maxWidth: 'calc(100vw - 32px)' }}
            />
            <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px', display: 'flex', flexWrap: 'wrap', justifyContent: 'center' }} />

            <Bar
              dataKey={meta.currentKey}
              name="Mùa Tết này"
              fill={meta.currentColor}
              radius={[6, 6, 0, 0]}
              maxBarSize={48}
            />
            <Bar
              dataKey={meta.historicalKey}
              name="Mọi năm (10 năm)"
              fill={meta.historicalColor}
              radius={[6, 6, 0, 0]}
              maxBarSize={48}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </article>
  );
}
