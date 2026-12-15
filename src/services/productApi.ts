import { getAdminToken } from "./adminAuth";
import { API_BASE_URL, getImageSources, resolveImageUrl } from "./imageUrl";
export { API_BASE_URL, PRODUCTION_API_BASE_URL } from "./imageUrl";



export type VariantType = "None" | "Size" | "Weight" | "Volume";
export interface ProductVariant {
  id: string;
  productId: string;
  label: string;
  price: number;
  originalPrice?: number;
  stock: number;
  sortOrder: number;
}
export interface ProductVariantInput {
  id?: string;
  label: string;
  price: number;
  originalPrice?: number;
  stock: number;
}
export interface BackendProduct {
  id: string;
  name: string;
  subtitle: string;
  badge?: string;
  badgeBg?: string;
  originalPrice: string;
  price: string;
  priceNumeric: number;
  rating: number;
  reviewCount?: number;
  image: string;
  images?: string[];
  category: string;
  light: string;
  stock: number;
  variantType: VariantType;
  variants: ProductVariant[];
  description: string;
}

export function validateVariantInputs(type: VariantType, variants: ProductVariantInput[]): string | null {
  if (type === "None") return null;
  if (variants.length === 0) return "Add at least one variant.";
  const labels = new Set<string>();
  for (const [index, variant] of variants.entries()) {
    const label = variant.label.trim();
    if (!label) return `Variant ${index + 1}: label is required.`;
    const normalized = label.toLocaleLowerCase();
    if (labels.has(normalized)) return `Variant ${index + 1}: labels must be unique.`;
    labels.add(normalized);
    if (!Number.isFinite(variant.price) || variant.price <= 0) return `Variant ${index + 1}: selling price must be greater than 0.`;
    if (variant.originalPrice !== undefined && (!Number.isFinite(variant.originalPrice) || variant.originalPrice < variant.price)) return `Variant ${index + 1}: original price must be at least the selling price.`;
    if (!Number.isInteger(variant.stock) || variant.stock < 0) return `Variant ${index + 1}: stock must be a non-negative whole number.`;
  }
  return null;
}

export function deriveVariantBaseFields(variants: ProductVariantInput[]): { price: number; stock: number } {
  const validPrices = variants.filter((variant) => variant.stock > 0 && Number.isFinite(variant.price) && variant.price > 0).map((variant) => variant.price);
  const fallbackPrices = variants.filter((variant) => Number.isFinite(variant.price) && variant.price > 0).map((variant) => variant.price);
  return { price: (validPrices.length || fallbackPrices.length) ? Math.min(...(validPrices.length ? validPrices : fallbackPrices)) : 0, stock: variants.reduce((total, variant) => total + (Number.isFinite(variant.stock) ? variant.stock : 0), 0) };
}
export function getVariantPricing(variant: ProductVariant | undefined, fallbackPrice: number): { sellingPrice: number; originalPrice?: number; discountPercent: number } {
  const sellingPrice = variant ? variant.price : fallbackPrice;
  const originalPrice = variant?.originalPrice && variant.originalPrice > sellingPrice ? variant.originalPrice : undefined;
  return { sellingPrice, originalPrice, discountPercent: originalPrice ? Math.round(((originalPrice - sellingPrice) / originalPrice) * 100) : 0 };
}
export interface ProductsApiResponse {
  success: boolean;
  count?: number;
  data: BackendProduct[];
  error?: string;
}

/**
 * Maps a backend product object to the Product format expected by ProductCard.
 */
export function mapBackendProductToCard(p: BackendProduct): Omit<BackendProduct, "badge"> & { badge: string; image: string } {
  return {
    ...p,
    badge: p.badge || "",
    image: resolveProductImage(p.image),
  };
}

/**
 * Resolves a product image from database representation to a displayable URL.
 * Handles backend /uploads/ paths, bundled asset paths (like /src/assets/products/img-1.png),
 * external/hosted URLs (http/https), and data/blob URIs.
 */
export function resolveProductImage(imagePath?: string): string {
  return resolveImageUrl(imagePath);
}

/** Returns the bounded URLs to try for a product image. */
export function getProductImageSources(imagePath?: string): string[] {
  return getImageSources(imagePath);
}
/**
 * Fetches all products from the Kanchan Backend API (GET /api/products).
 */
export async function getProductsApi(category?: string): Promise<BackendProduct[]> {
  const url = new URL(`${API_BASE_URL}/api/products`);
  if (category && category !== "all") {
    url.searchParams.set("category", category);
  }

  const response = await fetch(url.toString(), {
    method: "GET",
    headers: {
      Accept: "application/json",
    },
  });

  if (!response.ok) {
    let errorMsg = `Server returned status ${response.status} (${response.statusText})`;
    try {
      const errJson = await response.json();
      if (errJson && errJson.error) {
        errorMsg = errJson.error;
      }
    } catch {
      // response is not JSON
    }
    throw new Error(errorMsg);
  }

  const data: ProductsApiResponse = await response.json();
  if (!data.success || !Array.isArray(data.data)) {
    throw new Error(data.error || "Failed to retrieve products from server");
  }

  return data.data;
}

export class ApiError extends Error {
  status?: number;
  constructor(message: string, status?: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export interface SingleProductApiResponse {
  success: boolean;
  data: BackendProduct;
  error?: string;
}

/**
 * Fetches a single product by ID from the Kanchan Backend API (GET /api/products/:id).
 */
export async function getProductByIdApi(id: string): Promise<BackendProduct> {
  const cleanId = id.trim();
  if (!cleanId) {
    throw new ApiError("Product ID is required", 400);
  }

  const url = `${API_BASE_URL}/api/products/${encodeURIComponent(cleanId)}`;
  let response: Response;
  try {
    response = await fetch(url, {
      method: "GET",
      headers: {
        Accept: "application/json",
      },
    });
  } catch (netErr: unknown) {
    const msg =
      netErr instanceof Error ? netErr.message : "Failed to connect to backend server";
    throw new ApiError(msg, 0);
  }

  if (!response.ok) {
    let errorMsg = `Server returned status ${response.status} (${response.statusText})`;
    try {
      const errJson = await response.json();
      if (errJson && errJson.error) {
        errorMsg = errJson.error;
      }
    } catch {
      // response is not JSON
    }
    throw new ApiError(errorMsg, response.status);
  }

  const data: SingleProductApiResponse = await response.json();
  if (!data.success || !data.data) {
    throw new ApiError(data.error || `Product with ID '${cleanId}' not found`, 404);
  }

  return data.data;
}

export interface CreateProductInput {
  name: string;
  subtitle?: string;
  badge?: string;
  badgeBg?: string;
  originalPrice?: string;
  price: string;
  priceNumeric?: number;
  rating?: number;
  image?: string;
  images?: string[];
  category: string;
  light?: string;
  stock?: number;
  variantType?: VariantType;
  variants?: ProductVariantInput[];
  description?: string;
}

export type UpdateProductInput = Partial<CreateProductInput>;

export interface ProductActionResponse {
  success: boolean;
  message?: string;
  error?: string;
  data?: BackendProduct;
}

/**
 * Creates a new product in the Kanchan database (POST /api/products).
 * Protected route - requires active admin session token.
 */
export async function createProductApi(
  payload: CreateProductInput
): Promise<BackendProduct> {
  const token = getAdminToken();
  if (!token) {
    throw new ApiError("Admin authentication required. Please log in.", 401);
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/api/products`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
  } catch (netErr: unknown) {
    const msg =
      netErr instanceof Error ? netErr.message : "Failed to connect to backend server";
    throw new ApiError(msg, 0);
  }

  const data: ProductActionResponse | null = await response.json().catch(() => null);

  if (!response.ok || !data?.success) {
    const errorMsg =
      data?.error ||
      data?.message ||
      `Failed to create product (Server returned status ${response.status})`;
    throw new ApiError(errorMsg, response.status);
  }

  if (!data.data) {
    throw new ApiError("Server did not return created product data", response.status);
  }

  return data.data;
}

/**
 * Updates an existing product in the Kanchan database (PUT /api/products/:id).
 * Protected route - requires active admin session token.
 */
export async function updateProductApi(
  id: string,
  payload: UpdateProductInput
): Promise<BackendProduct> {
  const cleanId = id.trim();
  if (!cleanId) {
    throw new ApiError("Product ID is required", 400);
  }

  const token = getAdminToken();
  if (!token) {
    throw new ApiError("Admin authentication required. Please log in.", 401);
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/api/products/${encodeURIComponent(cleanId)}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
  } catch (netErr: unknown) {
    const msg =
      netErr instanceof Error ? netErr.message : "Failed to connect to backend server";
    throw new ApiError(msg, 0);
  }

  const data: ProductActionResponse | null = await response.json().catch(() => null);

  if (!response.ok || !data?.success) {
    const errorMsg =
      data?.error ||
      data?.message ||
      `Failed to update product (Server returned status ${response.status})`;
    throw new ApiError(errorMsg, response.status);
  }

  if (!data.data) {
    throw new ApiError("Server did not return updated product data", response.status);
  }

  return data.data;
}

/**
 * Deletes a product from the Kanchan database (DELETE /api/products/:id).
 * Protected route - requires active admin session token.
 */
export async function deleteProductApi(
  id: string
): Promise<{ success: boolean; message: string }> {
  const cleanId = id.trim();
  if (!cleanId) {
    throw new ApiError("Product ID is required", 400);
  }

  const token = getAdminToken();
  if (!token) {
    throw new ApiError("Admin authentication required. Please log in.", 401);
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/api/products/${encodeURIComponent(cleanId)}`, {
      method: "DELETE",
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
    });
  } catch (netErr: unknown) {
    const msg =
      netErr instanceof Error ? netErr.message : "Failed to connect to backend server";
    throw new ApiError(msg, 0);
  }

  const data: ProductActionResponse | null = await response.json().catch(() => null);

  if (!response.ok || !data?.success) {
    const errorMsg =
      data?.error ||
      data?.message ||
      `Failed to delete product (Server returned status ${response.status})`;
    throw new ApiError(errorMsg, response.status);
  }

  return {
    success: true,
    message: data.message || `Product with ID '${cleanId}' deleted successfully`,
  };
}

export interface UploadProductImageResponse {
  success: boolean;
  data?: {
    imageUrl: string;
  };
  imageUrl?: string;
  error?: string;
  message?: string;
}

const MAX_PRODUCT_IMAGE_SIZE = 5 * 1024 * 1024; // 5 MB
const ALLOWED_PRODUCT_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
];

/**
 * Uploads a raw binary product image to the backend (POST /api/admin/uploads/products).
 * Protected route - requires active admin session token.
 * Validates format (JPEG, PNG, WebP) and size (<= 5MB).
 * Sends raw File binary as request body with Content-Type header matching file.type.
 */
export async function uploadProductImageApi(file: File): Promise<string> {
  // 1. Client-side format validation (JPEG, PNG, WebP only)
  const mimeType = file.type?.toLowerCase();
  if (!mimeType || !ALLOWED_PRODUCT_IMAGE_TYPES.includes(mimeType)) {
    throw new ApiError(
      "Only JPEG, PNG, and WebP images are allowed for product uploads",
      400
    );
  }

  // 2. Client-side size validation (max 5 MB)
  if (file.size > MAX_PRODUCT_IMAGE_SIZE) {
    throw new ApiError(
      `File size exceeds 5MB limit (${(file.size / (1024 * 1024)).toFixed(2)} MB)`,
      400
    );
  }

  // 3. Admin authentication token validation
  const token = getAdminToken();
  if (!token) {
    throw new ApiError("Admin authentication required. Please log in.", 401);
  }

  // 4. Send raw binary directly in body (no FormData, Base64, or JSON)
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/api/admin/uploads/products`, {
      method: "POST",
      headers: {
        "Content-Type": file.type || "application/octet-stream",
        Authorization: `Bearer ${token}`,
      },
      body: file,
    });
  } catch (netErr: unknown) {
    const msg =
      netErr instanceof Error ? netErr.message : "Failed to connect to backend server";
    throw new ApiError(msg, 0);
  }

  const data: UploadProductImageResponse | null = await response.json().catch(() => null);

  if (!response.ok || !data?.success) {
    const errorMsg =
      data?.error ||
      data?.message ||
      `Failed to upload product image (Server returned status ${response.status})`;
    throw new ApiError(errorMsg, response.status);
  }

  const imageUrl = data.data?.imageUrl || data.imageUrl;
  if (!imageUrl) {
    throw new ApiError("Server did not return uploaded product image URL", response.status);
  }

  return imageUrl;
}
