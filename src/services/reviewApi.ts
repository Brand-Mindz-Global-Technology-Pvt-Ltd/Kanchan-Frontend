import { API_BASE_URL, getCustomerToken, clearCustomerSession } from './customerAuth';

export type ReviewStatus = 'pending' | 'approved' | 'rejected';
export interface ReviewImage { id: string; url?: string; storagePath?: string; mimeType: string; sortOrder: number; }
export interface ProductReview { id: string; productId: string; productName: string; customerName: string; orderNumber?: string; orderId?: string; orderItemId?: number; rating: number; reviewText: string; status: ReviewStatus; createdAt: string; moderationNote?: string; images: ReviewImage[]; verifiedPurchase: boolean; }
export interface ReviewSummary { averageRating: number; reviewCount: number; distribution: Record<'1'|'2'|'3'|'4'|'5', number>; }
export interface ProductReviewsResponse { reviews: ProductReview[]; summary: ReviewSummary; hasMore: boolean; }

export class ReviewApiError extends Error { status?: number; code?: string; constructor(message: string, status?: number, code?: string) { super(message); this.status = status; this.code = code; } }
async function json<T>(response: Response): Promise<T> { const body = await response.json().catch(() => null); if (!response.ok || !body?.success) { if (response.status === 401) clearCustomerSession(); throw new ReviewApiError(body?.error || 'Review request failed', response.status, body?.code); } return body.data as T; }
function customerHeaders(): HeadersInit { const token = getCustomerToken(); if (!token) throw new ReviewApiError('Please sign in to review a product.', 401, 'UNAUTHORIZED'); return { Accept: 'application/json', Authorization: `Bearer ${token}` }; }

export async function createReviewApi(input: { orderId: string; orderItemId: number; productId: string; rating: number; reviewText: string; expectedPhotoCount: number }): Promise<ProductReview> { const response = await fetch(`${API_BASE_URL}/api/reviews/create`, { method: 'POST', headers: { ...customerHeaders(), 'Content-Type': 'application/json' }, body: JSON.stringify(input) }); return json<ProductReview>(response); }
export async function uploadReviewPhotoApi(reviewId: string, file: File, sortOrder: number): Promise<ReviewImage> { const response = await fetch(`${API_BASE_URL}/api/reviews/${encodeURIComponent(reviewId)}/photos?sortOrder=${sortOrder}`, { method: 'POST', headers: { ...customerHeaders(), 'Content-Type': file.type }, body: file }); return json<ReviewImage>(response); }
export async function fetchMyReviewsApi(): Promise<ProductReview[]> { const response = await fetch(`${API_BASE_URL}/api/reviews/my`, { headers: customerHeaders() }); return json<ProductReview[]>(response); }
export async function fetchProductReviewsApi(productId: string, offset = 0): Promise<ProductReviewsResponse> { const response = await fetch(`${API_BASE_URL}/api/products/${encodeURIComponent(productId)}/reviews?limit=10&offset=${offset}`); return json<ProductReviewsResponse>(response); }
