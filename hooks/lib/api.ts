// lib/api.ts
const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080';
export async function fetchWithUser(endpoint: string, options: RequestInit = {}) {
  const userId = typeof window !== 'undefined' ? localStorage.getItem('rag_user_id') : '';

  const headers = new Headers(options.headers || {});
  if (userId) {
    headers.set('X-User-ID', userId);
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    throw new Error(`Erreur API (${response.status}): ${await response.text()}`);
  }

  return response;
}