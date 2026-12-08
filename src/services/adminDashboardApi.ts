import { getAdminToken, clearAdminSession } from "./adminAuth";

// Use environment variable if provided, fallback to standard backend port 5000
const API_BASE_URL = (
  (typeof import.meta !== "undefined" && import.meta.env?.VITE_API_URL) ||
  "http://localhost:5000"
).replace(/\/+$/, "");

export interface DashboardStats {
  realizedRevenue: number;
  pendingCodRevenue: number;
  totalOrders: number;
  pendingOrders: number;
  totalProducts: number;
  totalCustomers: number;
  lowStockCount: number;
  outOfStockCount: number;
}

export interface DashboardRecentOrder {
  id: string;
  orderNumber: string;
  customerName: string;
  orderDate: string;
  totalAmount: number;
  orderStatus: string;
  paymentMethod: string;
  paymentStatus: string;
}

export interface DashboardBestSeller {
  productId: string;
  name: string;
  category: string;
  price: string | number;
  image: string;
  soldQuantity: number;
  totalRevenue: number;
}

export interface DashboardTimelinePoint {
  date: string;
  dailyOrders: number;
  grossSales: number;
  realizedRevenue: number;
}

export interface AdminDashboardData {
  stats: DashboardStats;
  latestOrders: DashboardRecentOrder[];
  bestSellingProducts: DashboardBestSeller[];
  revenueTimeline: DashboardTimelinePoint[];
}

export class DashboardApiError extends Error {
  status?: number;
  constructor(message: string, status?: number) {
    super(message);
    this.name = "DashboardApiError";
    this.status = status;
  }
}

export async function getAdminDashboardApi(): Promise<AdminDashboardData> {
  const token = getAdminToken();
  if (!token) {
    throw new DashboardApiError("Admin authentication token required. Please log in.", 401);
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/api/admin/dashboard`, {
      method: "GET",
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
    });
  } catch (netErr: unknown) {
    const msg =
      netErr instanceof Error
        ? netErr.message
        : "Failed to connect to dashboard server";
    throw new DashboardApiError(`Network error: ${msg}`);
  }

  if (!response.ok) {
    if (response.status === 401) {
      clearAdminSession();
      throw new DashboardApiError("Admin session expired. Please log in again.", 401);
    }
    const errData = await response.json().catch(() => null);
    throw new DashboardApiError(
      errData?.error || `Failed to fetch dashboard metrics (HTTP ${response.status})`,
      response.status
    );
  }

  const data = await response.json().catch(() => null);
  if (!data?.success || !data?.data) {
    throw new DashboardApiError("Invalid dashboard data received from server.");
  }

  return data.data as AdminDashboardData;
}
