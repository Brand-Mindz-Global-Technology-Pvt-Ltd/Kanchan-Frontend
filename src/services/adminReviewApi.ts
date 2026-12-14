import { API_BASE_URL } from './customerAuth';
import { getAdminToken } from './adminAuth';
import type { ProductReview, ReviewStatus } from './reviewApi';

function headers(): HeadersInit { const token = getAdminToken(); return { Accept: 'application/json', Authorization: `Bearer ${token || ''}`, 'Content-Type': 'application/json' }; }
async function request<T>(url: string, init?: RequestInit): Promise<T> { const response = await fetch(url, { ...init, headers: { ...headers(), ...(init?.headers || {}) } }); const body = await response.json().catch(() => null); if (!response.ok || !body?.success) throw new Error(body?.error || 'Admin review request failed'); return body.data as T; }
export interface AdminReviewPage { reviews: ProductReview[]; total: number; page: number; limit: number; }
export function fetchAdminReviewsApi(params: { status?: ReviewStatus; search?: string; page?: number }): Promise<AdminReviewPage> { const q = new URLSearchParams(); if (params.status) q.set('status', params.status); if (params.search) q.set('search', params.search); q.set('page', String(params.page || 1)); return request<AdminReviewPage>(`${API_BASE_URL}/api/admin/reviews?${q}`); }
export function fetchAdminReviewCountApi(): Promise<{ total: number; pending: number; approved: number; rejected: number }> { return request<{ total: number; pending: number; approved: number; rejected: number }>(`${API_BASE_URL}/api/admin/reviews/pending-count`); }
export function moderateReviewApi(id: string, status: 'approve'|'reject', note?: string): Promise<ProductReview> { return request<ProductReview>(`${API_BASE_URL}/api/admin/reviews/${encodeURIComponent(id)}/${status}`, { method: 'POST', body: JSON.stringify({ note }) }); }
export function getAdminReviewImageUrl(reviewId: string, imageId: string): string { return `${API_BASE_URL}/api/reviews/${encodeURIComponent(reviewId)}/images/${encodeURIComponent(imageId)}?admin=1`; }

export async function fetchAdminReviewImageBlob(reviewId: string, imageId: string): Promise<Blob> { const response = await fetch(getAdminReviewImageUrl(reviewId, imageId), { headers: headers() }); if (!response.ok) throw new Error("Unable to load review photo"); return response.blob(); }
