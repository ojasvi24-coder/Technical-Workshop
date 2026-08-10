import type {
  AssistantAnswer,
  AuthPayload,
  DataScienceInsights,
  InventoryItem,
  ReconciliationSummary
} from '../types/inventory';

// VITE_API_URL lets the client point at a backend on a different origin (e.g. a
// Vercel-hosted frontend calling a Render-hosted API). Left unset, requests are
// same-origin relative paths, which works with the Vite dev proxy locally.
const API_BASE = import.meta.env.VITE_API_URL || '';

function buildHeaders(token?: string, extra: Record<string, string> = {}) {
  const headers = new Headers({ 'Content-Type': 'application/json', ...extra });
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  return headers;
}

async function parseResponse<T>(response: Response): Promise<T> {
  const isEmpty = response.status === 204;
  const data = isEmpty ? {} : await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error((data as { message?: string }).message || `Request failed (${response.status}).`);
  }
  return data as T;
}

export async function login(email: string, password: string): Promise<AuthPayload> {
  const response = await fetch(`${API_BASE}/api/auth/login`, {
    method: 'POST',
    headers: buildHeaders(),
    body: JSON.stringify({ email, password })
  });
  return parseResponse<AuthPayload>(response);
}

export async function logout(): Promise<void> {
  await fetch(`${API_BASE}/api/auth/logout`, { method: 'POST' }).catch(() => undefined);
}

export async function fetchInventory(): Promise<InventoryItem[]> {
  const response = await fetch(`${API_BASE}/api/inventory`, { headers: buildHeaders() });
  return parseResponse<InventoryItem[]>(response);
}

export interface InventoryPayload {
  name: string;
  category: string;
  quantity: number;
  status: InventoryItem['status'];
}

export async function createInventoryItem(payload: InventoryPayload, token: string): Promise<InventoryItem> {
  const response = await fetch(`${API_BASE}/api/inventory`, {
    method: 'POST',
    headers: buildHeaders(token),
    body: JSON.stringify(payload)
  });
  return parseResponse<InventoryItem>(response);
}

export async function updateInventoryItem(id: number, payload: InventoryPayload, token: string): Promise<InventoryItem> {
  const response = await fetch(`${API_BASE}/api/inventory/${id}`, {
    method: 'PUT',
    headers: buildHeaders(token),
    body: JSON.stringify(payload)
  });
  return parseResponse<InventoryItem>(response);
}

export async function deleteInventoryItem(id: number, token: string): Promise<void> {
  const response = await fetch(`${API_BASE}/api/inventory/${id}`, {
    method: 'DELETE',
    headers: buildHeaders(token)
  });
  await parseResponse<void>(response);
}

export async function fetchDataScienceInsights(): Promise<DataScienceInsights> {
  const response = await fetch(`${API_BASE}/api/insights/data-science`, { headers: buildHeaders() });
  return parseResponse<DataScienceInsights>(response);
}

export async function fetchReconciliation(): Promise<ReconciliationSummary> {
  const response = await fetch(`${API_BASE}/api/insights/reconciliation`, { headers: buildHeaders() });
  return parseResponse<ReconciliationSummary>(response);
}

export async function askAssistant(question: string, token: string): Promise<AssistantAnswer> {
  const response = await fetch(`${API_BASE}/api/assistant/ask`, {
    method: 'POST',
    headers: buildHeaders(token),
    body: JSON.stringify({ question })
  });
  return parseResponse<AssistantAnswer>(response);
}
