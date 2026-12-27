import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  CloudSun,
  Lightbulb,
  Settings,
  Sprout,
} from 'lucide-react';
import { explainDefoliation, fetchAiStatus } from '../services/api';
import type {
  AiExplanationResponse,
  AiStatusResponse,
  BudSize,
  MaiAnalysisResponse,
  MaiVariety,
  PlantingMedium,
} from '../types/mai';

interface CareGuidanceCardProps {
  variety: MaiVariety;
  budSize: BudSize;
  plantingMedium: PlantingMedium;
  tetYear: number;
  seasonalTempOffset: number;
  analysis: MaiAnalysisResponse;
}

const SESSION_KEY_NAME = 'mai_vang_detail_session_key';

const RISK_BADGE: Record<AiExplanationResponse['riskLevel'], { label: string; cls: string }> = {
  Low: {
    label: 'Thuận lợi',
    cls: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  },
  Medium: {
    label: 'Cần lưu ý',
    cls: 'border-amber-200 bg-amber-50 text-amber-800',
  },
  High: {
    label: 'Nên cẩn thận',
    cls: 'border-rose-200 bg-rose-50 text-rose-800',
  },
};

export function CareGuidanceCard({
  variety,
  budSize,
  plantingMedium,
  tetYear,
  seasonalTempOffset,
  analysis,
}: CareGuidanceCardProps) {
  const [serverConfigured, setServerConfigured] = useState<boolean>(false);
  const [statusLoaded, setStatusLoaded] = useState<boolean>(false);
  const [tempKey, setTempKey] = useState<string>(() => {
    try {
      return sessionStorage.getItem(SESSION_KEY_NAME) ?? '';
    } catch {
      return '';
    }
  });
  const [showKeySettings, setShowKeySettings] = useState<boolean>(false);

  const [detailed, setDetailed] = useState<AiExplanationResponse | null>(null);
  const [detailedSignature, setDetailedSignature] = useState<string | null>(null);
  const [showDetailed, setShowDetailed] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const currentSignature = `${variety}|${budSize}|${plantingMedium}|${tetYear}|${seasonalTempOffset.toFixed(1)}|${analysis.medianDate.solarDate}`;
  const isStale = detailed !== null && detailedSignature !== currentSignature;
  const canFetchDetailed = serverConfigured || tempKey.trim().length > 0;

  useEffect(() => {
    const controller = new AbortController();
    fetchAiStatus(controller.signal)
      .then((status: AiStatusResponse) => {
        setServerConfigured(status.isServerKeyConfigured);
        setStatusLoaded(true);
      })
      .catch(() => {
        setServerConfigured(false);
        setStatusLoaded(true);
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  const handleTempKeyChange = (value: string) => {
    setTempKey(value);
    try {
      if (value.trim()) {
        sessionStorage.setItem(SESSION_KEY_NAME, value.trim());
      } else {
        sessionStorage.removeItem(SESSION_KEY_NAME);
      }
    } catch {
      // Ignore storage access errors in restricted contexts
    }
  };

  const handleFetchDetailed = () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsLoading(true);
    setError(null);

    explainDefoliation(
      {
        variety,
        budSize,
        plantingMedium,
        tetYear,
        seasonalTempOffset,
      },
      serverConfigured ? undefined : tempKey,
      controller.signal
    )
      .then((res) => {
        setDetailed(res);
        setDetailedSignature(currentSignature);
        setShowDetailed(true);
        setIsLoading(false);
      })
      .catch((err: unknown) => {
        if ((err instanceof DOMException || err instanceof Error) && err.name === 'AbortError') {
          return;
        }
        setError(err instanceof Error ? err.message : 'Chưa thể tải thêm phân tích chi tiết lúc này.');
        setIsLoading(false);
      });
  };

  const { defaultGuidance } = analysis;
  const risk = detailed ? RISK_BADGE[detailed.riskLevel] : null;

  return (
    <section className="rounded-2xl border border-amber-200/80 bg-gradient-to-br from-amber-50/40 via-white to-emerald-50/25 p-5 shadow-sm">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-100 pb-3.5">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
            <BookOpen className="h-4 w-4" />
          </span>
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Lý do chọn ngày &amp; Việc cần làm từ giờ tới Tết
            </h3>
            <p className="text-xs text-slate-500">
              Hướng dẫn chăm sóc {analysis.varietyName} cho mùa Tết {analysis.tetInfo.canChi} ({analysis.tetInfo.solarDate.split('-').reverse().join('/')})
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {showDetailed && isStale && (
            <span className="rounded-full border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800">
              Thông số đã thay đổi — bấm để cập nhật
            </span>
          )}

          {showDetailed ? (
            <>
              <button
                type="button"
                onClick={() => setShowDetailed(false)}
                className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition hover:bg-slate-50 md:min-h-[36px]"
              >
                Xem lại hướng dẫn tóm tắt
              </button>
              {isStale && canFetchDetailed && (
                <button
                  type="button"
                  onClick={handleFetchDetailed}
                  disabled={isLoading}
                  className="min-h-[44px] rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-900 transition hover:bg-amber-100 disabled:opacity-60 md:min-h-[36px]"
                >
                  {isLoading ? 'Đang tải...' : 'Cập nhật phân tích'}
                </button>
              )}
            </>
          ) : (
            canFetchDetailed && (
              <button
                type="button"
                onClick={handleFetchDetailed}
                disabled={isLoading}
                className="min-h-[44px] rounded-xl border border-amber-300 bg-white px-3.5 py-2 text-xs font-semibold text-amber-900 shadow-xs transition hover:bg-amber-50 disabled:cursor-not-allowed disabled:opacity-60 md:min-h-[36px]"
              >
                {isLoading ? 'Đang tải...' : 'Xem phân tích chi tiết thêm'}
              </button>
            )
          )}

          {statusLoaded && !serverConfigured && (
            <button
              type="button"
              onClick={() => setShowKeySettings((open) => !open)}
              title="Cài đặt khóa phân tích mở rộng"
              aria-label="Cài đặt khóa phân tích mở rộng"
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-600 transition hover:border-amber-300 hover:text-amber-800 md:min-h-[36px] md:min-w-[36px] md:rounded-lg"
            >
              <Settings className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Hidden settings popover (only opened via gear icon when server key is empty) */}
      {statusLoaded && !serverConfigured && showKeySettings && (
        <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50/90 p-3">
          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
            Khóa dịch vụ phân tích mở rộng (chỉ lưu tạm trong phiên duyệt web)
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="password"
              value={tempKey}
              onChange={(e) => handleTempKeyChange(e.target.value)}
              placeholder="Dán khóa tạm thời..."
              autoComplete="off"
              className="min-w-[220px] flex-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800 outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-100"
            />
            {tempKey && (
              <button
                type="button"
                onClick={() => handleTempKeyChange('')}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-slate-600 hover:bg-slate-100"
              >
                Xóa khóa
              </button>
            )}
          </div>
        </div>
      )}

      {/* Error banner (non-blocking — default guidance stays visible below) */}
      {error && !isLoading && (
        <div className="mt-3 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      {/* Optional detailed view */}
      {showDetailed && detailed ? (
        <div className="mt-4 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <p className="max-w-3xl text-sm font-bold leading-snug text-slate-900">
              {detailed.headline}
            </p>
            {risk && (
              <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${risk.cls}`}>
                {risk.label}
              </span>
            )}
          </div>

          {detailed.whyThisDate.length > 0 && (
            <div className="rounded-xl border border-amber-100 bg-amber-50/60 p-3.5">
              <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-amber-900">
                <Lightbulb className="h-3.5 w-3.5 text-amber-600" />
                Vì sao chọn ngày này?
              </div>
              <ul className="space-y-1.5 text-xs leading-relaxed text-slate-700">
                {detailed.whyThisDate.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="rounded-xl border border-sky-100 bg-sky-50/50 p-3.5">
              <div className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-sky-900">
                <CloudSun className="h-3.5 w-3.5 text-sky-600" />
                Tác động thời tiết sắp tới
              </div>
              <p className="text-xs leading-relaxed text-slate-700">{detailed.weatherImpact}</p>
            </div>

            <div className="rounded-xl border border-emerald-100 bg-emerald-50/50 p-3.5">
              <div className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-emerald-900">
                <Sprout className="h-3.5 w-3.5 text-emerald-600" />
                Lưu ý riêng cho giống mai
              </div>
              <p className="text-xs leading-relaxed text-slate-700">{detailed.varietyAdvice}</p>
            </div>
          </div>

          {detailed.careChecklist.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-3.5">
              <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-slate-800">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                Việc cần làm từ giờ tới Tết
              </div>
              <ol className="space-y-2 text-xs leading-relaxed text-slate-700">
                {detailed.careChecklist.map((step, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-[10px] font-bold text-emerald-800">
                      {idx + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>
      ) : (
        /* Default immediate view — always visible without clicking */
        <div className="mt-4 space-y-4">
          <p className="text-sm font-semibold leading-relaxed text-slate-800">
            {defaultGuidance.summary}
          </p>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* Why this date */}
            <div className="rounded-xl border border-amber-100 bg-amber-50/60 p-4 lg:col-span-5">
              <div className="mb-2.5 flex items-center gap-1.5 text-xs font-bold text-amber-900">
                <Lightbulb className="h-3.5 w-3.5 text-amber-600" />
                Vì sao chọn ngày này?
              </div>
              <ul className="space-y-2 text-sm leading-relaxed text-slate-800">
                {defaultGuidance.whyThisDate.map((reason, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-600" />
                    <span>{reason}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Care timeline from now until Tet */}
            <div className="rounded-xl border border-slate-200 bg-white p-4 lg:col-span-7">
              <div className="mb-2.5 flex items-center gap-1.5 text-sm font-bold text-slate-900 md:text-xs">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Việc cần làm từ giờ tới Tết
              </div>
              <ol className="space-y-3 text-sm leading-relaxed text-slate-800">
                {defaultGuidance.careTimeline.map((step, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-xs font-bold text-emerald-900">
                      {idx + 1}
                    </span>
                    <div>
                      <div className="font-bold text-slate-900">{step.stage}</div>
                      <p className="mt-0.5 text-slate-700">{step.advice}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
