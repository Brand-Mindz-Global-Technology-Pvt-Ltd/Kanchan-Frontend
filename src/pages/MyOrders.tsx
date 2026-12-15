import { useState, useEffect, useMemo, useCallback } from "react";
import { useShop } from "../context/ShopContext";
import ProductImage from "../components/product/ProductImage";
import AboutEdgeLeaves from "../components/about/AboutEdgeLeaves";
import { getCustomerToken } from "../services/customerAuth";
import { fetchMyReviewsApi, type ProductReview } from "../services/reviewApi";
import ReviewFormModal from "../components/reviews/ReviewFormModal";
import {
  fetchCustomerOrdersApi,
  downloadOrderInvoiceApi,
  type CustomerOrder,
  type OrderStatus,
  type PaymentMethod,
  type PaymentStatus,
} from "../services/orderApi";

// Use only the image persisted with the order item. ProductImage renders a neutral placeholder when absent.
function getProductThumbnail(_productId: string, _productName: string, itemImage?: string): string | undefined {
  return itemImage?.trim() || undefined;
}

// Helper for date formatting
type OrderFilter = "all" | "toDeliver" | "cancelled" | "delivered";

const toDeliverStatuses: OrderStatus[] = ["pending", "confirmed", "processing", "shipped"];

function isInvoiceEligible(order: CustomerOrder): boolean {
  if (order.orderStatus === "cancelled" || order.orderStatus === "payment_failed") return false;
  if (order.paymentStatus === "failed" || order.paymentStatus === "refunded") return false;
  return order.paymentMethod === "cod" || (order.paymentMethod === "online" && order.paymentStatus === "paid");
}
function formatOrderDate(dateString: string): string {
  try {
    const d = new Date(dateString);
    if (isNaN(d.getTime())) return dateString;
    return d.toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  } catch {
    return dateString;
  }
}

// Compact Status Stepper
function CompactStatusTracker({ status }: { status: OrderStatus }) {
  const stages = [
    { key: "confirmed", label: "Confirmed" },
    { key: "processing", label: "Processing" },
    { key: "shipped", label: "Shipped" },
    { key: "delivered", label: "Delivered" },
  ];

  const activeIndex =
    status === "delivered"
      ? 3
      : status === "shipped"
      ? 2
      : status === "processing"
      ? 1
      : status === "cancelled" || status === "payment_failed"
      ? -1
      : 0;

  if (status === "payment_failed") {
    return (
      <div className="rounded-[10px] bg-[#FDF2F2] border border-[#F8B4B4] px-3 py-2 text-[12px] font-medium text-[#9B1C1C]">
        Online payment failed. No payment was captured for this order.
      </div>
    );
  }

  if (status === "cancelled") {
    return (
      <div className="rounded-[10px] bg-[#FDF2F2] border border-[#F8B4B4] px-3 py-2 text-[12px] font-medium text-[#9B1C1C]">
        This order has been cancelled.
      </div>
    );
  }

  return (
    <div className="w-full py-1">
      <div className="flex items-center w-full">
        {stages.map((stage, idx) => {
          const isCompleted = idx < activeIndex;
          const isCurrent = idx === activeIndex;

          return (
            <div key={stage.key} className="contents">
              <div className="flex flex-col items-center shrink-0">
                <div
                  className={`flex h-5 w-5 sm:h-6 sm:w-6 items-center justify-center rounded-full text-[9px] sm:text-[10px] font-bold ${
                    isCompleted || isCurrent
                      ? "bg-[#06452E] text-white"
                      : "bg-[#F3F5F1] border border-[#D5DDD2] text-[#8C9E91]"
                  }`}
                >
                  {isCompleted ? <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden="true"><path d="m5 12 4 4L19 6" strokeLinecap="round" strokeLinejoin="round" /></svg> : isCurrent ? <span className="h-2 w-2 rounded-full bg-current" aria-hidden="true" /> : idx + 1}
                </div>
                <span
                  className={`mt-1 text-[10px] sm:text-[11px] whitespace-nowrap ${
                    isCurrent
                      ? "font-bold text-[#06452E]"
                      : isCompleted
                      ? "font-medium text-[#185E28]"
                      : "text-[#8C9E91]"
                  }`}
                >
                  {stage.label}
                </span>
              </div>

              {idx < stages.length - 1 && (
                <div
                  className={`flex-1 h-[2px] mx-1.5 -mt-3.5 sm:-mt-4 ${
                    idx < activeIndex ? "bg-[#06452E]" : "bg-[#E2E8DE]"
                  }`}
                  aria-hidden="true"
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function MyOrders() {
  const { navigateTo } = useShop();

  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isGuest, setIsGuest] = useState(false);
  const [selectedStatusTab, setSelectedStatusTab] = useState<OrderFilter>("all");
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const [invoiceLoadingOrderId, setInvoiceLoadingOrderId] = useState<string | null>(null);
  const [myReviews, setMyReviews] = useState<ProductReview[]>([]);
  const [reviewTarget, setReviewTarget] = useState<{ orderId: string; orderItemId: number; productId: string; productName: string; image?: string } | null>(null);
  const [reviewNotice, setReviewNotice] = useState<string | null>(null);

  // Load orders for authenticated customer
  const loadOrders = useCallback(async () => {
    const token = getCustomerToken();
    if (!token) {
      setIsGuest(true);
      setIsLoading(false);
      return;
    }

    setIsGuest(false);
    setIsLoading(true);
    setLoadError(null);
    try {
      const data = await fetchCustomerOrdersApi();
      setOrders(data);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to load orders";
      setLoadError(msg);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOrders();
    if (getCustomerToken()) fetchMyReviewsApi().then(setMyReviews).catch(() => undefined);
  }, [loadOrders]);

  const toggleDetails = (orderId: string) => {
    setExpandedOrderId((prev) => (prev === orderId ? null : orderId));
  };

  const downloadInvoice = useCallback(async (order: CustomerOrder) => {
    if (invoiceLoadingOrderId || !isInvoiceEligible(order)) return;
    setInvoiceLoadingOrderId(order.id);
    try {
      const { blob, fileName } = await downloadOrderInvoiceApi(order.id);
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = fileName || `Kanchan-Garden-INV-${order.orderNumber}.pdf`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 0);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Unable to download invoice";
      window.alert(message);
    } finally {
      setInvoiceLoadingOrderId(null);
    }
  }, [invoiceLoadingOrderId]);
  const filteredOrders = useMemo(() => {
    switch (selectedStatusTab) {
      case "toDeliver":
        return orders.filter((order) => toDeliverStatuses.includes(order.orderStatus));
      case "cancelled":
        return orders.filter((order) => order.orderStatus === "cancelled");
      case "delivered":
        return orders.filter((order) => order.orderStatus === "delivered");
      case "all":
      default:
        return orders;
    }
  }, [orders, selectedStatusTab]);

  const getStatusBadge = (status: OrderStatus) => {
    switch (status) {
      case "confirmed":
        return (
          <span className="inline-flex items-center rounded-full bg-[#EAF4E8] border border-[#BBD7B9] px-2.5 py-0.5 text-[11px] font-semibold text-[#185E28]">
            Confirmed
          </span>
        );
      case "processing":
        return (
          <span className="inline-flex items-center rounded-full bg-[#FEF5E7] border border-[#F6DEB5] px-2.5 py-0.5 text-[11px] font-semibold text-[#8A5E08]">
            Processing
          </span>
        );
      case "shipped":
        return (
          <span className="inline-flex items-center rounded-full bg-[#EDF7ED] border border-[#C3E6CB] px-2.5 py-0.5 text-[11px] font-semibold text-[#1E7E34]">
            Shipped
          </span>
        );
      case "delivered":
        return (
          <span className="inline-flex items-center rounded-full bg-[#EAF4E8] border border-[#BBD7B9] px-2.5 py-0.5 text-[11px] font-semibold text-[#06452E]">
            Delivered
          </span>
        );
      case "payment_failed":
        return (
          <span className="inline-flex items-center rounded-full bg-[#FDF2F2] border border-[#F8B4B4] px-2.5 py-0.5 text-[11px] font-semibold text-[#9B1C1C]">
            Payment Failed
          </span>
        );
      case "cancelled":
        return (
          <span className="inline-flex items-center rounded-full bg-[#FDF2F2] border border-[#F8B4B4] px-2.5 py-0.5 text-[11px] font-semibold text-[#9B1C1C]">
            Cancelled
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center rounded-full bg-[#F3F4F6] border border-[#E5E7EB] px-2.5 py-0.5 text-[11px] font-semibold text-[#4B5563]">
            Pending
          </span>
        );
    }
  };

  const getPaymentStatusBadge = (
    paymentStatus: PaymentStatus,
    paymentMethod: PaymentMethod
  ) => {
    switch (paymentStatus) {
      case "paid":
        return (
          <span className="rounded-full bg-[#E8F5E9] border border-[#C8E6C9] px-2 py-0.5 text-[10.5px] font-semibold text-[#1B6E32]">
            Paid
          </span>
        );
      case "failed":
        return (
          <span className="rounded-full bg-[#FDF2F2] border border-[#F8B4B4] px-2 py-0.5 text-[10.5px] font-semibold text-[#9B1C1C]">
            Payment Failed
          </span>
        );
      case "refunded":
        return (
          <span className="rounded-full bg-[#E3F2FD] border border-[#BBDEFB] px-2 py-0.5 text-[10.5px] font-semibold text-[#1565C0]">
            Refunded
          </span>
        );
      default:
        return (
          <span className="rounded-full bg-[#FFF8E1] border border-[#FFE082] px-2 py-0.5 text-[10.5px] font-semibold text-[#B45309]">
            {paymentMethod === "cod" ? "Pay on Delivery" : "Payment Pending"}
          </span>
        );
    }
  };

  return (
    <div className="relative isolate min-h-screen w-full bg-[#F0F5EB] text-[#143826] overflow-x-hidden">
      {/* Font styles */}
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:wght@600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap');
        .font-serif-heading {
          font-family: 'Playfair Display', Georgia, serif;
        }
        .font-body {
          font-family: 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif;
        }
      `}</style>

      {/* About Us side border leaves */}
      <AboutEdgeLeaves includeMiddleLeaves />

      {/* Main Content Container */}
      <div className="relative z-10 font-body mx-auto max-w-[1080px] px-4 py-5 sm:px-6 lg:px-8 sm:py-7 w-full">
        {/* Simple Breadcrumbs */}
        <nav aria-label="Breadcrumb" className="mb-3 text-[12px] text-[#718073]">
          <ol className="flex items-center gap-1.5">
            <li>
              <button
                type="button"
                onClick={() => navigateTo("/")}
                className="hover:text-[#06452E] transition-colors cursor-pointer"
              >
                Home
              </button>
            </li>
            <li aria-hidden="true" className="text-[#A4B5A8]">/</li>
            <li>
              <button
                type="button"
                onClick={() => navigateTo("/profile")}
                className="hover:text-[#06452E] transition-colors cursor-pointer"
              >
                My Account
              </button>
            </li>
            <li aria-hidden="true" className="text-[#A4B5A8]">/</li>
            <li className="font-semibold text-[#06452E]" aria-current="page">
              My Orders
            </li>
          </ol>
        </nav>

        {/* Page Header */}
        <div className="mb-4 pb-3 border-b border-[#E8E4DA] flex items-baseline justify-between">
          <div>
            <h1 className="font-serif-heading text-[24px] sm:text-[28px] font-bold text-[#06452E]">
              My Orders
            </h1>
            <p className="mt-1 text-[13px] text-[#55695A]">
              Track, view details, and manage your recent botanical orders
            </p>
          </div>
          <span className="text-[12.5px] font-medium text-[#718073] shrink-0">
            {isLoading ? "Loading..." : `${orders.length} ${orders.length === 1 ? "order" : "orders"}`}
          </span>
        </div>

        {/* GUEST BANNER */}
        {isGuest && (
          <div className="rounded-[16px] border border-[#E0E6DA] bg-white p-8 text-center shadow-xs">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#EAF4E8] text-[#06452E]">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-6 w-6">
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                <circle cx="12" cy="7" r="4" />
              </svg>
            </div>
            <h3 className="mt-3 font-serif-heading text-[18px] font-bold text-[#18382B]">
              Sign in to view your orders
            </h3>
            <p className="mt-1 text-[13px] text-[#55695A] max-w-sm mx-auto">
              Please log in to your Kanchan account to track and manage your plant purchases.
            </p>
            <div className="mt-4 flex items-center justify-center gap-3">
              <a
                href="/login?redirect=/my-orders"
                className="inline-flex items-center justify-center rounded-full bg-[#06452E] px-6 py-2.5 text-[13px] font-semibold text-white shadow-xs hover:bg-[#043322]"
              >
                Sign In
              </a>
            </div>
          </div>
        )}

        {reviewNotice && <div className="mb-4 rounded-[14px] border border-[#BBD7B9] bg-[#EAF4E8] p-3 text-sm text-[#185E28]">{reviewNotice}</div>}
        {/* ERROR BANNER */}
        {loadError && (
          <div className="mb-4 flex items-center justify-between rounded-[14px] border border-[#F5C2C7] bg-[#FDF2F2] p-4 text-[13px] text-[#842029]">
            <span>{loadError}</span>
            <button
              type="button"
              onClick={loadOrders}
              className="rounded-full bg-[#842029] px-3.5 py-1 text-[11px] font-semibold text-white hover:bg-[#681820]"
            >
              Retry
            </button>
          </div>
        )}

        {/* Filter Tabs */}
        {!isGuest && (
          <div className="mb-5 flex flex-wrap gap-2">
            {[
              { id: "all" as const, label: "All Orders" },
              { id: "toDeliver" as const, label: "To Deliver" },
              { id: "cancelled" as const, label: "Cancelled" },
              { id: "delivered" as const, label: "Delivered" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSelectedStatusTab(tab.id)}
                className={`cursor-pointer rounded-full px-3.5 py-1.5 text-[12px] transition-all ${
                  selectedStatusTab === tab.id
                    ? "bg-[#06452E] text-white font-semibold shadow-xs"
                    : "bg-white border border-[#E0DCD2] text-[#55695A] hover:bg-[#F2EFE8]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}

        {/* LOADING SKELETON */}
        {isLoading && !isGuest && (
          <div className="space-y-4">
            {[1, 2].map((n) => (
              <div
                key={n}
                className="animate-pulse rounded-[16px] border border-[#E8E4DA] bg-white p-5 space-y-4"
              >
                <div className="flex justify-between">
                  <div className="h-5 w-36 rounded bg-[#EAF2E7]" />
                  <div className="h-5 w-20 rounded bg-[#EAF2E7]" />
                </div>
                <div className="flex gap-4">
                  <div className="h-16 w-16 rounded-[10px] bg-[#EAF2E7]" />
                  <div className="flex-1 space-y-2">
                    <div className="h-4 w-1/3 rounded bg-[#EAF2E7]" />
                    <div className="h-3 w-1/4 rounded bg-[#EAF2E7]" />
                  </div>
                </div>
                <div className="h-8 w-full rounded bg-[#F4F7F2]" />
              </div>
            ))}
          </div>
        )}

        {/* Orders List */}
        {!isLoading && !isGuest && (
          <>
            {filteredOrders.length === 0 ? (
              <div className="rounded-[16px] border border-[#E8E4DA] bg-white p-8 text-center shadow-xs">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#EAF4E8] text-[#06452E]">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-6 w-6">
                    <rect x="2" y="3" width="20" height="14" rx="2" />
                    <line x1="8" y1="21" x2="16" y2="21" />
                    <line x1="12" y1="17" x2="12" y2="21" />
                  </svg>
                </div>
                <h3 className="mt-3 font-serif-heading text-[17px] font-bold text-[#18382B]">
                  No Orders Found
                </h3>
                <p className="mt-1 text-[13px] text-[#637C6A]">
                  {selectedStatusTab === "all"
                    ? "You haven't placed any orders yet. Discover our climate-acclimatized plants to begin your indoor garden!"
                    : selectedStatusTab === "toDeliver"
                    ? "You have no active deliveries right now."
                    : selectedStatusTab === "cancelled"
                    ? "You have no cancelled orders."
                    : "You have no delivered orders yet."}
                </p>
                <button
                  type="button"
                  onClick={() => navigateTo("/plants")}
                  className="mt-4 cursor-pointer inline-flex items-center gap-1.5 rounded-[8px] bg-[#06452E] px-4 py-2 text-[12.5px] font-semibold text-white shadow-xs hover:bg-[#043322]"
                >
                  Browse Plants &rarr;
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {filteredOrders.map((order) => {
                  const isExpanded = expandedOrderId === order.id;

                  // Render items from order.items or order.products
                  const orderItemsList =
                    order.items && order.items.length > 0
                      ? order.items
                      : (order.products || []).map((p) => ({
                           id: undefined,
                           productId: p.productId,
                           productName: p.productName,
                            variantId: p.variantId,
                            variant: p.variant,
                          quantity: p.quantity,
                          price: p.price,
                          totalPrice: p.price * p.quantity,
                          discountPerUnit: 0,
                          totalSavings: 0,
                          image: "",
                        }));

                  return (
                    <div
                      key={order.id}
                      className="overflow-hidden rounded-[20px] border border-[#D5DFD3] bg-[#FFFFFF] shadow-[0_4px_16px_rgba(6,69,46,0.10)] transition-all hover:border-[#C0D1BE] hover:shadow-[0_6px_20px_rgba(6,69,46,0.14)]"
                    >
                      {/* 1. Header: Order ID, Date, Payment Method on left, Status on right */}
                      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-5 sm:py-3.5 border-b border-[#D5DFD3] bg-[#F4F8F1] text-[12.5px]">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono font-bold text-[#06452E]">
                            #{order.orderNumber}
                          </span>
                          <span className="text-[#C4C9BF]">{"\u2022"}</span>
                          <span className="text-[#718073]">
                            {formatOrderDate(order.orderDate)}
                          </span>
                          <span className="text-[#C4C9BF]">{"\u2022"}</span>
                          <span className="rounded-full bg-[#EAF4E8] px-2 py-0.5 text-[10.5px] font-semibold text-[#185E28]">
                            {order.paymentMethod === "cod"
                              ? "Cash on Delivery"
                              : "Online Payment"}
                          </span>
                          {getPaymentStatusBadge(order.paymentStatus, order.paymentMethod)}
                        </div>

                        <div>{getStatusBadge(order.orderStatus)}</div>
                      </div>

                      {/* 2. Product Section: neatly aligned rows with consistent images */}
                      <div className="px-4 py-3.5 sm:px-5 sm:py-4 space-y-3">
                        {orderItemsList.map((item, idx) => (
                          <div key={idx} className="flex items-center gap-3.5 sm:gap-4">
                            {/* Consistent product thumbnail */}
                            <ProductImage
                              src={getProductThumbnail(
                                item.productId,
                                item.productName,
                                (item as any).image
                              )}
                              alt={item.productName}
                              className="h-14 w-14 sm:h-16 sm:w-16 rounded-[10px] bg-[#FAF8F3] border border-[#EBE7DF] object-contain p-1 shrink-0"
                            />

                            {/* Product details */}
                            <div className="min-w-0 flex-1">
                              <h3 className="text-[14px] sm:text-[15px] font-semibold text-[#18382B] truncate leading-snug">
                                {item.productName}
                              </h3>
                              <p className="mt-1 text-[12px] text-[#718073]">
                                {item.variant && <><span className="font-medium text-[#18382B]">{item.variant}</span><span className="mx-2 text-[#C4C9BF]">|</span></>}Qty: <span className="font-medium text-[#18382B]">{item.quantity}</span>
                                <span className="mx-2 text-[#C4C9BF]">|</span>
                                <span>{"\u20B9"}{item.price.toLocaleString("en-IN")} each</span>
                              </p>
                            </div>
                              {order.orderStatus === "delivered" && item.id && (() => { const existing = myReviews.find((review) => review.orderId === order.id && review.productId === item.productId); return existing ? <span className="shrink-0 rounded-full bg-[#EAF4E8] px-2 py-1 text-[10px] font-semibold text-[#185E28]">{existing.status === "pending" ? "Pending Approval" : existing.status === "approved" ? "Approved" : "Rejected"}</span> : <button type="button" onClick={() => setReviewTarget({ orderId: order.id, orderItemId: item.id!, productId: item.productId, productName: item.productName, image: item.image })} className="shrink-0 rounded-lg border border-[#BBD7B9] bg-[#F4F8F1] px-2.5 py-1.5 text-[10.5px] font-bold text-[#06452E]">Write Review</button>; })()}
                          </div>
                        ))}
                      </div>

                      {/* 3. Bottom Footer Row: TOTAL amount left, View Details right */}
                      <div className="flex items-center justify-between px-4 py-3 sm:px-5 sm:py-3.5 border-t border-[#D5DFD3] bg-[#FFFFFF]">
                        <div className="flex items-baseline gap-1.5">
                          <span className="text-[12px] text-[#718073]">Order Total:</span>
                          <span className="font-serif-heading font-bold text-[16px] sm:text-[17px] text-[#06452E]">
                            {"\u20B9"}{order.totalAmount.toLocaleString("en-IN")}
                          </span>
                        </div>

                                                <div className="flex flex-wrap items-center justify-end gap-2">
                          {isInvoiceEligible(order) && (
                            <button
                              type="button"
                              onClick={() => downloadInvoice(order)}
                              disabled={invoiceLoadingOrderId !== null}
                              className="inline-flex cursor-pointer items-center gap-1.5 rounded-[10px] border border-[#BBD7B9] bg-[#F4F8F1] px-3.5 py-2 text-[11.5px] font-bold text-[#06452E] shadow-xs transition hover:bg-[#EAF4E8] disabled:cursor-not-allowed disabled:opacity-60"
                              aria-label={`Download invoice for ${order.orderNumber}`}
                            >
                              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                                <path d="M12 3v12m0 0 4-4m-4 4-4-4M5 21h14" strokeLinecap="round" strokeLinejoin="round" />
                              </svg>
                              <span>{invoiceLoadingOrderId === order.id ? "Preparing..." : "Download Invoice"}</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => toggleDetails(order.id)}
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-[10px] bg-[#06452E] px-3.5 py-2 text-[11.5px] font-bold text-white shadow-[0_3px_10px_rgba(6,69,46,0.18)] transition hover:bg-[#043824]"
                            aria-expanded={isExpanded}
                          >
                            <span>{isExpanded ? "Hide Details" : "View Details"}</span>
                            <svg viewBox="0 0 24 24" className={`h-3.5 w-3.5 transition-transform ${isExpanded ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round" /></svg>
                          </button>
                        </div>
                      </div>

                      {/* 4. Collapsible Details: Tracking and Delivery Address */}
                      {isExpanded && (
                        <div className="px-4 pb-4 pt-3 sm:px-5 sm:pb-5 border-t border-[#D5DFD3] bg-[#F4F8F1]/45 space-y-3 animate-fadeIn">
                          <div className="rounded-[10px] bg-white border border-[#E8E4DA] p-3 sm:p-4 shadow-xs">
                            <CompactStatusTracker status={order.orderStatus} />
                          </div>

                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-[12px]">
                            {order.customerAddress && (
                              <div className="rounded-[10px] bg-white border border-[#E8E4DA] p-3">
                                <span className="font-semibold text-[#18382B] block mb-1">
                                  Delivery Address
                                </span>
                                <p className="text-[#5E7163] leading-relaxed">
                                  {order.customerAddress}
                                </p>
                              </div>
                            )}

                            <div className="rounded-[10px] bg-white border border-[#E8E4DA] p-3">
                              <span className="font-semibold text-[#18382B] block mb-1">
                                Payment Details
                              </span>
                              <div className="space-y-1 text-[#5E7163]">
                                <div className="flex justify-between">
                                  <span>Payment Method:</span>
                                  <span className="font-semibold text-[#18382B]">
                                    {order.paymentMethod === "cod" ? "Cash on Delivery (COD)" : "Online Payment"}
                                  </span>
                                </div>
                                <div className="flex justify-between">
                                  <span>Payment Status:</span>
                                  <span className="font-semibold text-[#18382B] uppercase text-[11px]">
                                    {order.paymentStatus === "pending"
                                      ? order.paymentMethod === "cod"
                                        ? "Pay on Delivery"
                                        : "Payment Pending"
                                      : order.paymentStatus}
                                  </span>
                                </div>
                                {order.merchantTransactionId && (
                                  <div className="flex justify-between gap-2">
                                    <span>Merchant Order ID:</span>
                                    <span className="font-mono font-medium text-[#18382B] text-[11px] truncate">
                                      {order.merchantTransactionId}
                                    </span>
                                  </div>
                                )}
                                {order.transactionId && (
                                  <div className="flex justify-between gap-2">
                                    <span>Gateway Transaction ID:</span>
                                    <span className="font-mono font-semibold text-[#18382B] text-[11px] truncate">
                                      {order.transactionId}
                                    </span>
                                  </div>
                                )}
                                <div className="flex justify-between">
                                  <span>Delivery Fee:</span>
                                  <span className="font-semibold text-[#185E28]">
                                    {order.deliveryFee === 0 ? "FREE" : `${"\u20B9"}${order.deliveryFee}`}
                                  </span>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      {reviewTarget && <ReviewFormModal {...reviewTarget} onClose={() => setReviewTarget(null)} onSubmitted={(review) => { setMyReviews((prev) => [...prev, review]); setReviewTarget(null); setReviewNotice("Review submitted successfully. It is awaiting admin approval."); }} />}
      </div>
    </div>
  );
}
