import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3 } from 'lucide-react';
import type { MaiAnalysisResponse, ScenarioResult } from '../types/mai';

interface ScenarioDistributionChartProps {
  data: MaiAnalysisResponse;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: ScenarioResult }>;
}

function ScenarioTooltip({ active, payload }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }

  const s = payload[0].payload;
  return (
    <div className="min-w-[210px] rounded-xl border border-slate-200 bg-white/95 p-3 text-xs shadow-lg backdrop-blur">
      <div className="mb-1.5 border-b border-slate-100 pb-1 font-bold text-slate-900">
        Mùa Tết {s.year}
      </div>
      <div className="space-y-1 tabular-nums">
        <div className="flex justify-between gap-3">
          <span className="text-slate-500">Ngày nên lặt lá:</span>
          <span className="font-semibold text-amber-700">
            {s.defoliationDate.split('-').reverse().join('/')}
          </span>
        </div>
        <div className="flex justify-between gap-3">
          <span className="text-slate-500">Âm lịch:</span>
          <span className="font-semibold text-slate-800">{s.defoliationLunar}</span>
        </div>
        <div className="flex justify-between gap-3">
          <span className="text-slate-500">Trước Tết:</span>
          <span className="font-bold text-amber-800">{s.daysBeforeTet} ngày</span>
        </div>
        <div className="flex justify-between gap-3 border-t border-slate-100 pt-1">
          <span className="text-slate-500">Nhiệt độ TB:</span>
          <span className="font-semibold text-orange-600">{s.avgTemp.toFixed(1)}°C</span>
        </div>
        <div className="flex justify-between gap-3">
          <span className="text-slate-500">Tổng lượng mưa:</span>
          <span className="font-semibold text-sky-600">{s.totalRain.toFixed(1)} mm</span>
        </div>
      </div>
    </div>
  );
}

export function ScenarioDistributionChart({ data }: ScenarioDistributionChartProps) {
  const { scenarioDistribution, medianDate, recommendedWindowStart, recommendedWindowEnd, varietyName } = data;

  const minDays = Math.min(...scenarioDistribution.map((s) => s.daysBeforeTet));
  const maxDays = Math.max(...scenarioDistribution.map((s) => s.daysBeforeTet));

  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-100 text-amber-700">
            <BarChart3 className="h-4 w-4" />
          </span>
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Kinh nghiệm 10 mùa Tết gần đây tại Đà Nẵng — {varietyName}
            </h3>
            <p className="text-xs text-slate-500">
              Số ngày nhà vườn cần lặt lá trước Mùng 1 Tết qua từng năm (cột đậm: nằm trong khung ngày lặt lá an toàn)
            </p>
          </div>
        </div>
        <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
          Ngày đẹp nhất: {medianDate.solarFormatted} ({medianDate.lunarFormatted})
        </span>
      </div>

      {/* Clean milestone legend strip — zero inline collisions */}
      <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs font-semibold text-slate-700">
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block w-5 border-t-2 border-dashed border-amber-700" />
          <span>Nên lặt: {medianDate.daysBeforeTet} ngày trước Tết ({medianDate.solarFormatted})</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-xs bg-amber-600" />
          <span>Trong khung an toàn</span>
        </span>
      </div>

      <div className="h-[240px] w-full sm:h-[260px] md:h-[300px]">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={scenarioDistribution} margin={{ top: 12, right: 14, left: -10, bottom: 4 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
            <XAxis
              dataKey="year"
              tick={{ fontSize: 11, fill: '#475569' }}
              tickLine={false}
              minTickGap={20}
            />
            <YAxis
              width={42}
              domain={[Math.max(0, minDays - 3), maxDays + 3]}
              tick={{ fontSize: 11, fill: '#475569' }}
              tickLine={false}
              axisLine={false}
              unit=" ng"
            />
            <Tooltip
              content={<ScenarioTooltip />}
              cursor={{ fill: 'rgba(251, 191, 36, 0.12)' }}
              allowEscapeViewBox={{ x: false, y: false }}
              wrapperStyle={{ zIndex: 30, maxWidth: 'calc(100vw - 32px)' }}
            />

            <Bar dataKey="daysBeforeTet" name="Số ngày trước Tết" radius={[6, 6, 0, 0]} maxBarSize={44}>
              {scenarioDistribution.map((entry) => {
                // Note: earlier date => more daysBeforeTet
                const inSafeWindow =
                  entry.daysBeforeTet <= recommendedWindowStart.daysBeforeTet &&
                  entry.daysBeforeTet >= recommendedWindowEnd.daysBeforeTet;
                return (
                  <Cell
                    key={entry.year}
                    fill={inSafeWindow ? '#d97706' : '#fcd34d'}
                  />
                );
              })}
            </Bar>

            <ReferenceLine
              y={medianDate.daysBeforeTet}
              stroke="#b45309"
              strokeWidth={2}
              strokeDasharray="5 3"
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </article>
  );
}
