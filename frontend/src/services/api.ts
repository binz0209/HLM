import type {
  AiExplanationResponse,
  AiStatusResponse,
  AnalyzeRequest,
  CompareRequest,
  MaiAnalysisResponse,
  MaiComparisonResponse,
  TetYearInfo,
} from '../types/mai';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '');

async function handleResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    let message = `Lỗi máy chủ (${response.status})`;
    try {
      const data = (await response.json()) as { detail?: string; message?: string; title?: string };
      const extracted = data.detail ?? data.message ?? data.title;
      if (extracted) {
        message = extracted;
      }
    } catch {
      // Ignore JSON parsing failure and use default status message
    }
    throw new Error(message);
  }

  return (await response.json()) as T;
}

export async function fetchTetYears(signal?: AbortSignal): Promise<TetYearInfo[]> {
  const response = await fetch(`${API_BASE_URL}/api/mai/tet-years`, { signal });
  return handleResponse<TetYearInfo[]>(response);
}

export async function analyzeMai(
  request: AnalyzeRequest,
  signal?: AbortSignal
): Promise<MaiAnalysisResponse> {
  const response = await fetch(`${API_BASE_URL}/api/mai/analyze`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(request),
    signal,
  });
  return handleResponse<MaiAnalysisResponse>(response);
}

export async function compareMai(
  request: CompareRequest,
  signal?: AbortSignal
): Promise<MaiComparisonResponse> {
  const response = await fetch(`${API_BASE_URL}/api/mai/compare`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(request),
    signal,
  });
  return handleResponse<MaiComparisonResponse>(response);
}

export async function fetchAiStatus(signal?: AbortSignal): Promise<AiStatusResponse> {
  const response = await fetch(`${API_BASE_URL}/api/mai/ai-status`, { signal });
  return handleResponse<AiStatusResponse>(response);
}

export async function explainDefoliation(
  request: AnalyzeRequest,
  optionalApiKey?: string,
  signal?: AbortSignal
): Promise<AiExplanationResponse> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  const trimmedKey = optionalApiKey?.trim();
  if (trimmedKey) {
    headers['X-Gemini-Api-Key'] = trimmedKey;
  }

  const response = await fetch(`${API_BASE_URL}/api/mai/explain`, {
    method: 'POST',
    headers,
    body: JSON.stringify(request),
    signal,
  });
  return handleResponse<AiExplanationResponse>(response);
}
