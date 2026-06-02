import type { EDAResult, ReportResponse, UploadResponse } from '@/types/eda';

const API_BASE = import.meta.env.VITE_API_BASE || '';

async function parseError(response: Response): Promise<string> {
  try {
    const data = (await response.json()) as { error?: string };
    return data.error || `Request failed (${response.status})`;
  } catch {
    return `Request failed (${response.status})`;
  }
}

export async function uploadCsv(file: File): Promise<UploadResponse> {
  const formData = new FormData();
  formData.append('file', file);

  const response = await fetch(`${API_BASE}/api/upload`, {
    method: 'POST',
    body: formData,
  });

  if (!response.ok) {
    throw new Error(await parseError(response));
  }

  return response.json();
}

export async function analyzeData(sessionId: string, csvContent: string): Promise<EDAResult> {
  const response = await fetch(`${API_BASE}/api/analyze`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sessionId, csvContent }),
  });

  if (!response.ok) {
    throw new Error(await parseError(response));
  }

  return response.json();
}

export async function generateReport(edaResult: EDAResult): Promise<ReportResponse> {
  const response = await fetch(`${API_BASE}/api/report`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ edaResult }),
  });

  if (!response.ok) {
    throw new Error(await parseError(response));
  }

  return response.json();
}

export async function fetchSampleFile(): Promise<File> {
  const response = await fetch('/sample/benz-train-s.csv');
  if (!response.ok) {
    throw new Error('Sample file not found');
  }
  const blob = await response.blob();
  return new File([blob], 'benz-train-s.csv', { type: 'text/csv' });
}
