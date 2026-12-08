import { useState, useEffect, useCallback, useMemo } from "react";
import AdminStatCard from "../../components/admin/AdminStatCard";
import {
  getAdminDashboardApi,
  DashboardApiError,
  type AdminDashboardData,
  type DashboardTimelinePoint,
} from "../../services/adminDashboardApi";
import { resolveProductImage } from "../../services/productApi";

interface DashboardProps {
  onNavigate?: (path: string) => void;
}

export default function Dashboard({ onNavigate }: DashboardProps) {
  const [data, setData] = useState<AdminDashboardData | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [hoveredPoint, setHoveredPoint] = useState<DashboardTimelinePoint | null>(null);

  const loadDashboardData = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const result = await getAdminDashboardApi();
      setData(result);
    } catch (err: unknown) {
      const isAuthError = err instanceof DashboardApiError && err.status === 401;
      const msg = isAuthError
        ? "Your admin session has expired. Please log in again to view dashboard metrics."
        : err instanceof Error
        ? err.message
        : "Failed to connect to dashboard server. Please check your backend connection.";
      setErrorMessage(msg);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  const getStatusColor = (status: string) => {
    switch (status?.toLowerCase()) {
      case "delivered":
        return "bg-[#E8F5E9] text-[#1A7D4E]";
      case "processing":
        return "bg-[#E3F2FD] text-[#1565C0]";
      case "shipped":
        return "bg-[#FFF3E0] text-[#E65100]";
      case "pending":
        return "bg-[#FFF8E1] text-[#F57C00]";
      case "cancelled":
        return "bg-[#FFEBEE] text-[#C62828]";
      default:
        return "bg-gray-100 text-gray-700";
    }
  };

  // SVG Chart Calculation
  const timelinePoints = useMemo(() => {
    return data?.revenueTimeline || [];
  }, [data]);

  const chartMetrics = useMemo(() => {
    if (timelinePoints.length === 0) {
      return { maxVal: 1000, pointsGross: "", pointsRealized: "" };
    }
    const maxSale = Math.max(...timelinePoints.map((p) => p.grossSales), 500);
    const maxVal = Math.ceil(maxSale * 1.15); // Add headroom

    const width = 600;
    const height = 180;
    const paddingX = 40;
    const paddingY = 20;
    const chartW = width - paddingX * 2;
    const chartH = height - paddingY * 2;

    const count = timelinePoints.length;
    const stepX = count > 1 ? chartW / (count - 1) : chartW / 2;

    const grossCoords = timelinePoints.map((p, idx) => {
      const x = paddingX + (count > 1 ? idx * stepX : chartW / 2);
      const y = height - paddingY - (p.grossSales / maxVal) * chartH;
      return { x, y, point: p };
    });

    const realizedCoords = timelinePoints.map((p, idx) => {
      const x = paddingX + (count > 1 ? idx * stepX : chartW / 2);
      const y = height - paddingY - (p.realizedRevenue / maxVal) * chartH;
      return { x, y, point: p };
    });

    return {
      maxVal,
      grossCoords,
      realizedCoords,
      width,
      height,
      paddingX,
      paddingY,
    };
  }, [timelinePoints]);

  return (
    <div className="space-y-8 animate-fade-in-up">
      {/* Error Alert Banner */}
      {errorMessage && (
        <div className="rounded-[18px] border border-[#FCA5A5] bg-[#FEF2F2] p-4 text-[13.5px] text-[#991B1B] flex items-center justify-between shadow-xs">
          <div className="flex items-center gap-2.5">
            <span className="text-lg">⚠️</span>
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={loadDashboardData}
            className="cursor-pointer font-bold text-[#DC2626] underline hover:no-underline ml-4 text-xs sm:text-sm shrink-0"
          >
            Retry Connection
          </button>
        </div>
      )}

      {/* Loading Skeletons for Stat Cards */}
      {isLoading && !data && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="rounded-[22px] border border-[#E6EADF] bg-white p-6 shadow-[0_4px_20px_rgba(20,56,38,0.06)] animate-pulse"
            >
              <div className="h-4 w-24 bg-gray-200 rounded-md mb-3" />
              <div className="h-8 w-32 bg-gray-300 rounded-md mb-3" />
              <div className="h-3.5 w-28 bg-gray-100 rounded-md" />
            </div>
          ))}
        </div>
      )}

      {/* Primary KPI Summary Cards */}
      {data && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8">
          <AdminStatCard
            title="Realized Revenue"
            value={`₹${data.stats.realizedRevenue.toLocaleString()}`}
            icon="💰"
            trend={
              data.stats.pendingCodRevenue > 0
                ? `+ ₹${data.stats.pendingCodRevenue.toLocaleString()} in transit COD`
                : "Confirmed collections"
            }
            trendUp={true}
            color="#06452E"
          />
          <AdminStatCard
            title="Total Orders"
            value={data.stats.totalOrders}
            icon="📦"
            trend={
              data.stats.pendingOrders > 0
                ? `${data.stats.pendingOrders} pending fulfillment`
                : "All orders fulfilled"
            }
            trendUp={data.stats.pendingOrders === 0}
            color="#0B6640"
          />
          <AdminStatCard
            title="Total Products"
            value={data.stats.totalProducts}
            icon="🌿"
            trend={
              data.stats.lowStockCount > 0 || data.stats.outOfStockCount > 0
                ? `${data.stats.lowStockCount} low stock · ${data.stats.outOfStockCount} out of stock`
                : "Healthy inventory stock"
            }
            trendUp={data.stats.lowStockCount === 0 && data.stats.outOfStockCount === 0}
            color="#106850"
          />
          <AdminStatCard
            title="Total Customers"
            value={data.stats.totalCustomers}
            icon="👥"
            trend="Active customer accounts"
            trendUp={true}
            color="#157A60"
          />
        </div>
      )}

      {/* Revenue & Sales Analytics Chart Section */}
      <div className="rounded-[22px] border border-[#E6EADF] bg-white p-6 shadow-[0_4px_20px_rgba(20,56,38,0.06)]">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
          <div>
            <h3 className="text-lg font-bold text-[#06452E]">Sales & Revenue Trend (Last 14 Days)</h3>
            <p className="text-xs text-[#7A8C80] mt-0.5">
              Daily gross order value compared against confirmed collected revenue
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs font-semibold">
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-full bg-[#06452E]" />
              <span className="text-[#06452E]">Gross Sales</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-full bg-[#10B981]" />
              <span className="text-[#06452E]">Realized Revenue</span>
            </div>
          </div>
        </div>

        {isLoading && !data ? (
          <div className="h-48 flex items-center justify-center bg-[#F8F9F7] rounded-xl animate-pulse">
            <span className="text-xs text-[#7A8C80]">Loading sales chart...</span>
          </div>
        ) : timelinePoints.length === 0 ? (
          <div className="h-48 flex flex-col items-center justify-center bg-[#F8F9F7] rounded-xl p-6 text-center">
            <span className="text-2xl mb-1.5">📊</span>
            <p className="text-sm font-semibold text-[#06452E]">No Sales History In The Last 14 Days</p>
            <p className="text-xs text-[#7A8C80] mt-1">
              New customer checkout activity will be automatically graphed here.
            </p>
          </div>
        ) : (
          <div className="relative w-full overflow-hidden">
            {/* Hover Tooltip Overlay */}
            {hoveredPoint && (
              <div className="absolute top-2 right-4 z-10 bg-[#06452E] text-white px-3 py-1.5 rounded-lg shadow-md text-xs pointer-events-none">
                <span className="font-bold">{hoveredPoint.date}</span>: {hoveredPoint.dailyOrders} {hoveredPoint.dailyOrders === 1 ? "order" : "orders"} · Gross ₹{hoveredPoint.grossSales.toLocaleString()} · Realized ₹{hoveredPoint.realizedRevenue.toLocaleString()}
              </div>
            )}

            {/* Responsive SVG Chart */}
            <div className="w-full aspect-[3/1] min-h-[180px]">
              <svg
                viewBox={`0 0 ${chartMetrics.width} ${chartMetrics.height}`}
                className="w-full h-full overflow-visible"
              >
                {/* Horizontal Guide Grid Lines */}
                {[0, 0.5, 1].map((ratio) => {
                  const y =
                    chartMetrics.height -
                    chartMetrics.paddingY -
                    ratio * (chartMetrics.height - chartMetrics.paddingY * 2);
                  const labelVal = Math.round(ratio * chartMetrics.maxVal);
                  return (
                    <g key={ratio}>
                      <line
                        x1={chartMetrics.paddingX}
                        y1={y}
                        x2={chartMetrics.width - chartMetrics.paddingX}
                        y2={y}
                        stroke="#E8ECE4"
                        strokeDasharray="4 4"
                        strokeWidth="1"
                      />
                      <text
                        x={chartMetrics.paddingX - 8}
                        y={y + 3}
                        textAnchor="end"
                        fontSize="9"
                        fill="#7A8C80"
                      >
                        ₹{labelVal}
                      </text>
                    </g>
                  );
                })}

                {/* Gross Sales Polyline */}
                {chartMetrics.grossCoords && chartMetrics.grossCoords.length > 1 && (
                  <polyline
                    fill="none"
                    stroke="#06452E"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={chartMetrics.grossCoords.map((c) => `${c.x},${c.y}`).join(" ")}
                  />
                )}

                {/* Realized Sales Polyline */}
                {chartMetrics.realizedCoords && chartMetrics.realizedCoords.length > 1 && (
                  <polyline
                    fill="none"
                    stroke="#10B981"
                    strokeWidth="2"
                    strokeDasharray="3 3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={chartMetrics.realizedCoords.map((c) => `${c.x},${c.y}`).join(" ")}
                  />
                )}

                {/* Data Points on Timeline */}
                {chartMetrics.grossCoords &&
                  chartMetrics.grossCoords.map((c, idx) => (
                    <g
                      key={idx}
                      className="cursor-pointer group"
                      onMouseEnter={() => setHoveredPoint(c.point)}
                      onMouseLeave={() => setHoveredPoint(null)}
                    >
                      <circle
                        cx={c.x}
                        cy={c.y}
                        r="4.5"
                        fill="#06452E"
                        stroke="#FFFFFF"
                        strokeWidth="2"
                        className="transition-transform duration-150 hover:scale-150"
                      />
                      {/* X-Axis Date Labels */}
                      <text
                        x={c.x}
                        y={chartMetrics.height - 4}
                        textAnchor="middle"
                        fontSize="9"
                        fill="#7A8C80"
                        className="font-medium"
                      >
                        {c.point.date.slice(5)}
                      </text>
                    </g>
                  ))}
              </svg>
            </div>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Recent Orders Section */}
        <div className="rounded-[22px] border border-[#E6EADF] bg-white p-6 shadow-[0_4px_20px_rgba(20,56,38,0.06)] flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-6">
              <div>
                <h3 className="text-lg font-bold text-[#06452E]">Recent Orders</h3>
                <p className="text-xs text-[#7A8C80] mt-0.5">Latest order events from MySQL</p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate?.("/admin/orders")}
                className="text-sm font-semibold text-[#06452E] hover:text-[#0B6640] transition-colors cursor-pointer"
              >
                View All &rarr;
              </button>
            </div>

            {isLoading && !data ? (
              <div className="space-y-3">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-10 bg-gray-100 rounded-lg animate-pulse" />
                ))}
              </div>
            ) : !data || data.latestOrders.length === 0 ? (
              <div className="py-12 text-center text-[#7A8C80] text-sm bg-[#F8F9F7] rounded-xl">
                <span>📦 No orders recorded yet in database.</span>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-[#EAEFE5]">
                      <th className="text-left pb-3 text-[11px] font-bold text-[#06452E] uppercase tracking-wider">
                        Order ID
                      </th>
                      <th className="text-left pb-3 text-[11px] font-bold text-[#06452E] uppercase tracking-wider">
                        Customer
                      </th>
                      <th className="text-left pb-3 text-[11px] font-bold text-[#06452E] uppercase tracking-wider">
                        Total
                      </th>
                      <th className="text-left pb-3 text-[11px] font-bold text-[#06452E] uppercase tracking-wider">
                        Status
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EAEFE5]">
                    {data.latestOrders.map((order) => (
                      <tr key={order.id} className="hover:bg-[#F8F9F7] transition-colors">
                        <td className="py-3.5 text-xs font-semibold text-[#06452E]">
                          {order.orderNumber}
                        </td>
                        <td className="py-3.5 text-xs text-[#5A6C60] font-medium truncate max-w-[120px]">
                          {order.customerName}
                        </td>
                        <td className="py-3.5 text-xs font-bold text-[#06452E]">
                          ₹{order.totalAmount.toLocaleString()}
                        </td>
                        <td className="py-3.5">
                          <span
                            className={`text-[10.5px] px-2.5 py-1 rounded-full font-bold uppercase tracking-wider ${getStatusColor(
                              order.orderStatus
                            )}`}
                          >
                            {order.orderStatus}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Best-Selling Products Section */}
        <div className="rounded-[22px] border border-[#E6EADF] bg-white p-6 shadow-[0_4px_20px_rgba(20,56,38,0.06)] flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-6">
              <div>
                <h3 className="text-lg font-bold text-[#06452E]">Best-Selling Products</h3>
                <p className="text-xs text-[#7A8C80] mt-0.5">
                  Ranked by verified order item checkout volume
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate?.("/admin/products")}
                className="text-sm font-semibold text-[#06452E] hover:text-[#0B6640] transition-colors cursor-pointer"
              >
                View All &rarr;
              </button>
            </div>

            {isLoading && !data ? (
              <div className="space-y-3">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-14 bg-gray-100 rounded-xl animate-pulse" />
                ))}
              </div>
            ) : !data || data.bestSellingProducts.length === 0 ? (
              <div className="py-12 text-center text-[#7A8C80] text-sm bg-[#F8F9F7] rounded-xl">
                <span>🌿 No product sales recorded yet. Completed orders will appear here.</span>
              </div>
            ) : (
              <div className="space-y-3">
                {data.bestSellingProducts.map((product, index) => (
                  <div
                    key={product.productId}
                    className="flex items-center gap-3.5 p-3.5 bg-[#F8F9F7] rounded-xl hover:bg-[#F0F2EE] transition-colors"
                  >
                    <div className="w-8 h-8 bg-[#06452E] rounded-lg flex items-center justify-center text-white font-bold text-xs shrink-0">
                      {index + 1}
                    </div>
                    <div className="w-10 h-10 rounded-lg overflow-hidden border border-[#E8F0E5] bg-white shrink-0">
                      <img
                        src={resolveProductImage(product.image)}
                        alt={product.name}
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          (e.currentTarget as HTMLImageElement).src =
                            "/src/assets/products/img-1.png";
                        }}
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs sm:text-sm font-semibold text-[#06452E] truncate">
                        {product.name}
                      </p>
                      <p className="text-[11px] text-[#7A8C80] truncate">{product.category}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-xs sm:text-sm font-bold text-[#06452E]">
                        {typeof product.price === "number" ? `₹${product.price}` : product.price}
                      </p>
                      <p className="text-[11px] font-semibold text-[#1B6E32]">
                        {product.soldQuantity} {product.soldQuantity === 1 ? "unit sold" : "units sold"}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
