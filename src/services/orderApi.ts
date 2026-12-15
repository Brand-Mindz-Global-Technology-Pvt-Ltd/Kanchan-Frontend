import {
  API_BASE_URL,
  getCustomerToken,
  clearCustomerSession,
} from "./customerAuth";
import type { CustomerAddress } from "./addressApi";

export type PaymentMethod = "cod" | "online";
export type PaymentStatus = "pending" | "paid" | "failed" | "refunded";
export type OrderStatus =
  | "pending"
  | "confirmed"
  | "processing"
  | "shipped"
  | "delivered"
  | "cancelled"
  | "payment_failed";

export interface OrderItem {
  id?: number;
  productId: string;
  variantId?: string;
  productName: string;
  variant?: string;
  potType?: string;
  price: number;
  originalPrice?: number;
  discountPerUnit: number;
  quantity: number;
  totalPrice: number;
  totalSavings: number;
  image: string;
}

export interface OrderProduct {
  productId: string;
  variantId?: string;
  variant?: string;
  originalPrice?: number;
  productName: string;
  quantity: number;
  price: number;
}

export interface CustomerOrder {
  id: string;
  orderNumber: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  customerAddress: string;
  deliveryAddress: CustomerAddress;
  items: OrderItem[];
  products: OrderProduct[];
  itemCount: number;
  subtotal: number;
  totalSavings: number;
  deliveryFee: number;
  freeShippingThreshold: number;
  totalAmount: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  transactionId?: string;
  merchantTransactionId?: string;
  paymentCollectedAt?: string;
  orderStatus: OrderStatus;
  orderDate: string;
  createdAt: string;
  updatedAt: string;
}

export interface BackendCheckoutSummary {
  customerId: string;
  items: OrderItem[];
  itemCount: number;
  subtotal: number;
  totalSavings: number;
  discount: number;
  deliveryFee: number;
  isFreeShipping: boolean;
  freeShippingThreshold: number;
  totalPayable: number;
  currency: "INR";
}

export interface CreateOrderInput {
  deliveryAddressId: string;
  paymentMethod?: PaymentMethod;
  items?: Array<{
    productId: string;
    variantId?: string;
    quantity?: number;
    variant?: string;
    potType?: string;
  }>;
  buyNowItem?: {
    productId: string;
    variantId?: string;
    quantity?: number;
    variant?: string;
    potType?: string;
  };
  isBuyNow?: boolean;
}

export interface PrepareOnlinePaymentInput {
  deliveryAddressId: string;
  idempotencyKey: string;
  items?: CreateOrderInput["items"];
  buyNowItem?: CreateOrderInput["buyNowItem"];
}

export interface PreparedOnlinePaymentData {
  merchantOrderId: string;
  checkoutUrl: string;
  expiresAt: string | null;
  provider: "phonepe";
  status: "initiated" | "pending";
  pricing: BackendCheckoutSummary;
  reused: boolean;
}

export interface CustomerPaymentStatusData {
  merchantOrderId: string;
  provider: "phonepe";
  status: PaymentStatus | "initiated";
  gatewayState?: string;
  gatewayTransactionId?: string;
  failureReason?: string;
  totalAmount: number;
  currency: "INR";
  verifiedAt?: string;
  finalizedAt?: string;
  order?: CustomerOrder;
}

export class OrderApiError extends Error {
  status?: number;
  code?: string;
  constructor(message: string, status?: number, code?: string) {
    super(message);
    this.name = "OrderApiError";
    this.status = status;
    this.code = code;
  }
}

/**
 * Fetches authoritative server-calculated checkout pricing summary (GET /api/orders/summary).
 */
export async function fetchCheckoutSummaryApi(): Promise<BackendCheckoutSummary> {
  const token = getCustomerToken();
  if (!token) {
    throw new OrderApiError("Please sign in to view checkout summary.", 401, "UNAUTHORIZED");
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/api/orders/summary`, {
      method: "GET",
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
    });
  } catch (netErr: unknown) {
    const msg = netErr instanceof Error ? netErr.message : "Network error";
    throw new OrderApiError(`Unable to connect to order server: ${msg}`);
  }

  if (!response.ok) {
    if (response.status === 401) {
      clearCustomerSession();
      throw new OrderApiError("Session expired. Please sign in again.", 401, "UNAUTHORIZED");
    }
    const errData = await response.json().catch(() => null);
    throw new OrderApiError(
      errData?.error || `Failed to fetch checkout summary (HTTP ${response.status})`,
      response.status
    );
  }

  const json = await response.json().catch(() => null);
  if (!json || !json.success || !json.data) {
    throw new OrderApiError("Invalid checkout summary response from server");
  }

  return json.data as BackendCheckoutSummary;
}

/**
 * Creates a new COD order for the authenticated customer in MySQL.
 * Online payment orders must NOT use this endpoint directly.
 */
export async function createOrderApi(
  input: CreateOrderInput
): Promise<CustomerOrder> {
  const token = getCustomerToken();
  if (!token) {
    throw new OrderApiError("Please sign in to place your order.", 401, "UNAUTHORIZED");
  }

  if (input.paymentMethod && input.paymentMethod !== "cod") {
    throw new OrderApiError(
      "Online payment orders require verified gateway payment before order confirmation.",
      400,
      "ONLINE_PAYMENT_REQUIRES_VERIFICATION"
    );
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/api/orders`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        deliveryAddressId: input.deliveryAddressId,
        paymentMethod: "cod",
        ...(input.items ? { items: input.items } : {}),
        ...(input.buyNowItem ? { buyNowItem: input.buyNowItem } : {}),
        ...(input.isBuyNow !== undefined ? { isBuyNow: input.isBuyNow } : {}),
      }),
    });
  } catch (netErr: unknown) {
    const msg = netErr instanceof Error ? netErr.message : "Network error";
    throw new OrderApiError(`Unable to connect to order server: ${msg}`);
  }

  if (!response.ok) {
    if (response.status === 401) {
      clearCustomerSession();
      throw new OrderApiError("Session expired. Please sign in again.", 401, "UNAUTHORIZED");
    }
    const errData = await response.json().catch(() => null);
    const rawError: string = errData?.message || errData?.error || `Failed to create order (HTTP ${response.status})`;

    // Clean up backend prefix tags e.g. INSUFFICIENT_STOCK: ...
    let code: string | undefined;
    let cleanMessage = rawError;
    const match = rawError.match(/^([A-Z_]+):\s*(.+)$/);
    if (match) {
      code = match[1];
      cleanMessage = match[2];
    }

    throw new OrderApiError(cleanMessage, response.status, code);
  }

  const json = await response.json().catch(() => null);
  if (!json || !json.success || !json.data) {
    throw new OrderApiError("Failed to parse created order response");
  }

  return json.data as CustomerOrder;
}

/**
 * Fetches all orders for the currently authenticated customer from MySQL.
 */
export async function fetchCustomerOrdersApi(): Promise<CustomerOrder[]> {
  const token = getCustomerToken();
  if (!token) {
    throw new OrderApiError("Please sign in to view your orders.", 401, "UNAUTHORIZED");
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/api/orders`, {
      method: "GET",
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
    });
  } catch (netErr: unknown) {
    const msg = netErr instanceof Error ? netErr.message : "Network error";
    throw new OrderApiError(`Unable to connect to orders server: ${msg}`);
  }

  if (!response.ok) {
    if (response.status === 401) {
      clearCustomerSession();
      throw new OrderApiError("Session expired. Please sign in again.", 401, "UNAUTHORIZED");
    }
    const errData = await response.json().catch(() => null);
    throw new OrderApiError(
      errData?.error || `Failed to fetch orders (HTTP ${response.status})`,
      response.status
    );
  }

  const json = await response.json().catch(() => null);
  if (!json || !json.success || !Array.isArray(json.data)) {
    throw new OrderApiError("Unexpected response format from order server");
  }

  return json.data as CustomerOrder[];
}

/**
 * Fetches details of a single order.
 */
export async function fetchOrderDetailsApi(orderId: string): Promise<CustomerOrder> {
  const token = getCustomerToken();
  if (!token) {
    throw new OrderApiError("Please sign in to view this order.", 401, "UNAUTHORIZED");
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/api/orders/${encodeURIComponent(orderId)}`, {
      method: "GET",
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
    });
  } catch (netErr: unknown) {
    const msg = netErr instanceof Error ? netErr.message : "Network error";
    throw new OrderApiError(`Unable to connect to order server: ${msg}`);
  }

  if (!response.ok) {
    if (response.status === 401) {
      clearCustomerSession();
      throw new OrderApiError("Session expired. Please sign in again.", 401, "UNAUTHORIZED");
    }
    const errData = await response.json().catch(() => null);
    throw new OrderApiError(
      errData?.error || `Failed to fetch order details (HTTP ${response.status})`,
      response.status
    );
  }

  const json = await response.json().catch(() => null);
  if (!json || !json.success || !json.data) {
    throw new OrderApiError("Failed to parse order details response");
  }

  return json.data as CustomerOrder;
}

/** Downloads a server-generated invoice for an owned, eligible order. */
export async function downloadOrderInvoiceApi(orderId: string): Promise<{ blob: Blob; fileName?: string }> {
  const token = getCustomerToken();
  if (!token) {
    throw new OrderApiError("Please sign in to download your invoice.", 401, "UNAUTHORIZED");
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/api/orders/${encodeURIComponent(orderId)}/invoice.pdf`, {
      method: "GET",
      headers: {
        Accept: "application/pdf",
        Authorization: `Bearer ${token}`,
      },
    });
  } catch (netErr: unknown) {
    const msg = netErr instanceof Error ? netErr.message : "Network error";
    throw new OrderApiError(`Unable to connect to invoice server: ${msg}`);
  }

  if (!response.ok) {
    if (response.status === 401) {
      clearCustomerSession();
      throw new OrderApiError("Session expired. Please sign in again.", 401, "UNAUTHORIZED");
    }
    const errData = await response.json().catch(() => null);
    throw new OrderApiError(
      errData?.error || `Failed to download invoice (HTTP ${response.status})`,
      response.status,
      errData?.code
    );
  }

  const contentType = response.headers.get("content-type") || "";
  if (!contentType.toLowerCase().includes("application/pdf")) {
    throw new OrderApiError("The invoice response was not a PDF.");
  }

  const disposition = response.headers.get("content-disposition") || "";
  const fileName = disposition.match(/filename="([^"]+)"/i)?.[1];
  return { blob: await response.blob(), fileName };
}
function parseErrorResponsePayload(
  errData: { message?: string; error?: string } | null,
  status: number,
  fallbackText: string
): OrderApiError {
  const rawError = errData?.message || errData?.error || `${fallbackText} (HTTP ${status})`;
  let code: string | undefined;
  let cleanMessage = rawError;
  const match = rawError.match(/^([A-Z_]+):\s*(.+)$/);
  if (match) {
    code = match[1];
    cleanMessage = match[2];
  }
  return new OrderApiError(cleanMessage, status, code);
}

/**
 * Prepares a PhonePe Standard Checkout session via POST /api/payments/online/prepare.
 * Backend validates cart/stock/address, persists an immutable snapshot with idempotency,
 * and returns PhonePe's hosted checkout URL without deducting stock or clearing cart.
 */
export async function prepareOnlinePaymentApi(
  input: PrepareOnlinePaymentInput
): Promise<PreparedOnlinePaymentData> {
  const token = getCustomerToken();
  if (!token) {
    throw new OrderApiError("Please sign in to pay online.", 401, "UNAUTHORIZED");
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/api/payments/online/prepare`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
        "Idempotency-Key": input.idempotencyKey,
      },
      body: JSON.stringify({
        deliveryAddressId: input.deliveryAddressId,
        idempotencyKey: input.idempotencyKey,
        ...(input.items ? { items: input.items } : {}),
        ...(input.buyNowItem ? { buyNowItem: input.buyNowItem } : {}),
      }),
    });
  } catch (netErr: unknown) {
    const msg = netErr instanceof Error ? netErr.message : "Network error";
    throw new OrderApiError(`Unable to connect to payment server: ${msg}`);
  }

  const json = await response.json().catch(() => null);
  if (!response.ok || !json?.success || !json?.data) {
    if (response.status === 401) {
      clearCustomerSession();
      throw new OrderApiError("Session expired. Please sign in again.", 401, "UNAUTHORIZED");
    }
    throw parseErrorResponsePayload(json, response.status, "Failed to initiate online payment");
  }

  return json.data as PreparedOnlinePaymentData;
}

/**
 * Checks authoritative payment status via GET /api/payments/status/:merchantOrderId.
 */
export async function fetchPaymentStatusApi(
  merchantOrderId: string
): Promise<CustomerPaymentStatusData> {
  const token = getCustomerToken();
  if (!token) {
    throw new OrderApiError("Please sign in to verify your payment.", 401, "UNAUTHORIZED");
  }

  let response: Response;
  try {
    response = await fetch(
      `${API_BASE_URL}/api/payments/status/${encodeURIComponent(merchantOrderId.trim())}`,
      {
        method: "GET",
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${token}`,
        },
      }
    );
  } catch (netErr: unknown) {
    const msg = netErr instanceof Error ? netErr.message : "Network error";
    throw new OrderApiError(`Unable to connect to payment server: ${msg}`);
  }

  const json = await response.json().catch(() => null);
  if (!response.ok || !json?.success || !json?.data) {
    if (response.status === 401) {
      clearCustomerSession();
      throw new OrderApiError("Session expired. Please sign in again.", 401, "UNAUTHORIZED");
    }
    throw parseErrorResponsePayload(json, response.status, "Failed to check payment status");
  }

  return json.data as CustomerPaymentStatusData;
}

