import { createPortal } from "react-dom";
import { useShop } from "../../context/ShopContext";

interface CartOrderSummaryProps {
  subtotal: number;
  totalSavings: number;
  deliveryFee?: number | null;
  totalPayable?: number | null;
  freeShippingThreshold?: number;
}

export default function CartOrderSummary({
  subtotal,
  totalSavings,
  deliveryFee: propDeliveryFee,
  totalPayable: propTotalPayable,
  freeShippingThreshold: propThreshold,
}: CartOrderSummaryProps) {
  const {
    cartItems,
    totalCount,
    deliveryFee: contextDeliveryFee,
    totalPayable: contextTotalPayable,
    freeShippingThreshold: contextThreshold,
    isCartLoading,
    isCartMutating,
  } = useShop();

  const deliveryFee =
    propDeliveryFee !== undefined ? propDeliveryFee : contextDeliveryFee;
  const totalPayable =
    propTotalPayable !== undefined ? propTotalPayable : contextTotalPayable;
  const freeShippingThreshold = propThreshold ?? contextThreshold;
  const itemCount = totalCount;
  const isPricingPending = isCartLoading || isCartMutating || deliveryFee === null || totalPayable === null;
  const isCheckoutBlocked = cartItems.length === 0 || isPricingPending;

  const handleScrollToSummary = () => {
    const el = document.getElementById("cart-order-summary");
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  return (
    <>
      <div
        id="cart-order-summary"
        className="checkout-summary-card scroll-mt-24 rounded-[22px] border border-[#E6EADF] bg-white p-5 sm:p-6 shadow-[0_4px_20px_rgba(20,56,38,0.06)] w-full max-w-full min-w-0 lg:flex-1 lg:flex lg:flex-col"
      >
        {/* Title */}
        <h3 className="font-serif-heading text-[18px] font-bold text-[#18382B] sm:text-[20px]">
          Order Summary
        </h3>

        {/* Financial Breakdown Rows */}
        <div className="mt-3.5 space-y-2 text-[12px] sm:text-[12.5px]">
          {/* Bag Subtotal */}
          <div className="flex items-center justify-between text-[#5E7163]">
            <span>
              Bag Subtotal ({itemCount} {itemCount === 1 ? "item" : "items"})
            </span>
            <span className="font-semibold text-[#18382B]">
              ₹{subtotal.toLocaleString("en-IN")}
            </span>
          </div>

          {/* Plant Transit Insurance */}
          <div className="flex items-center justify-between text-[#5E7163]">
            <span className="flex items-center gap-1">
              Plant Transit Insurance
              <span
                className="cursor-help text-[#9EAAA0]"
                title="Full protection against transit shocks"
              >
                ℹ
              </span>
            </span>
            <span className="font-semibold text-[#1B6E32]">FREE</span>
          </div>

          {/* Delivery Cost (Authoritative Backend Calculation) */}
          <div className="flex items-center justify-between text-[#5E7163]">
            <span>Delivery Cost</span>
            <span
              className={`font-semibold ${
                deliveryFee === 0 ? "text-[#1B6E32]" : "text-[#18382B]"
              }`}
            >
              {cartItems.length === 0
                ? "₹0"
                : deliveryFee === null || isCartLoading || isCartMutating
                ? "Calculating..."
                : deliveryFee === 0
                ? "FREE"
                : `₹${deliveryFee.toLocaleString("en-IN")}`}
            </span>
          </div>

          {cartItems.length > 0 && !isCartMutating && deliveryFee !== null && deliveryFee > 0 && (
            <p className="text-[10.5px] text-[#718073]">
              Add ₹{Math.max(0, freeShippingThreshold - subtotal).toLocaleString("en-IN")} more for free delivery (₹{freeShippingThreshold}+).
            </p>
          )}
        </div>

        {/* Total Payable Row */}
        <div className="mt-3.5 border-t border-[#F0F4EC] pt-3">
          <div className="flex items-baseline justify-between">
            <span className="text-[13.5px] sm:text-[14px] font-bold text-[#18382B]">
              Total Payable
            </span>
            <span className="font-serif-heading text-[20px] font-bold text-[#06452E] sm:text-[22px]">
              {cartItems.length === 0
                ? "₹0"
                : totalPayable === null || isCartLoading || isCartMutating
                ? "Calculating..."
                : `₹${totalPayable.toLocaleString("en-IN")}`}
            </span>
          </div>
          <p className="mt-0.5 text-[10.5px] text-[#718073]">
            Inclusive of all greenhouse taxes
          </p>

          {/* Total Savings Pill (if any backend savings) */}
          {totalSavings > 0 && (
            <div className="mt-2 flex items-center justify-between rounded-[8px] bg-[#EDF7ED] px-2.5 py-1 text-[11px] font-semibold text-[#1B6E32]">
              <span>Total Savings On This Order</span>
              <span>₹{totalSavings.toLocaleString("en-IN")}</span>
            </div>
          )}
        </div>

        {/* Primary CTA: Proceed to Secure Checkout */}
        <a
          href="/address"
          aria-disabled={isCheckoutBlocked}
          onClick={(e) => {
            if (isCheckoutBlocked) {
              e.preventDefault();
            }
          }}
          className={`btn-premium mt-auto hidden md:flex h-12 w-full items-center justify-center gap-2 rounded-[12px] bg-[#06452E] px-6 text-[13px] font-bold uppercase tracking-wider text-white shadow-xs transition ${
            isCheckoutBlocked
              ? "opacity-60 cursor-not-allowed"
              : "cursor-pointer hover:bg-[#043824] active:scale-98"
          }`}
        >
          <span>{isCartMutating ? "Updating Cart..." : "Proceed to Secure Checkout"}</span>
          <span className="text-[15px]" aria-hidden="true">
            &rarr;
          </span>
        </a>
      </div>

      {/* Mobile Sticky Bottom Checkout Bar (Mobile Only: md:hidden) */}
      {cartItems.length > 0 &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed bottom-0 left-0 right-0 z-50 md:hidden bg-[#FCFAF4] border-t border-[#DDE5D6] shadow-[0_-4px_25px_rgba(20,56,38,0.12)] px-3.5 sm:px-5 py-2.5"
            style={{
              paddingBottom: "max(0.625rem, env(safe-area-inset-bottom, 0.625rem))",
            }}
          >
            <div className="mx-auto flex max-w-lg items-center justify-between gap-2">
              <div className="flex flex-col justify-center shrink-0 min-w-0 pr-1 font-sans">
                <span className="text-[9.5px] sm:text-[10px] font-bold uppercase tracking-wider text-[#5E7163] leading-none">
                  TOTAL PAYABLE
                </span>
                <span className="mt-0.5 font-sans text-[17px] sm:text-[18.5px] font-bold tracking-tight text-[#06452E] leading-tight whitespace-nowrap">
                  {totalPayable === null || isCartLoading || isCartMutating
                    ? "..."
                    : `₹${totalPayable.toLocaleString("en-IN")}`}
                </span>
                <button
                  type="button"
                  onClick={handleScrollToSummary}
                  className="mt-0.5 text-left font-sans text-[10px] sm:text-[10.5px] font-semibold text-[#06452E] underline underline-offset-2 transition hover:text-[#043824] cursor-pointer"
                >
                  View Details
                </button>
              </div>

              <a
                href="/address"
                aria-disabled={isCheckoutBlocked}
                onClick={(e) => {
                  if (isCheckoutBlocked) {
                    e.preventDefault();
                  }
                }}
                className={`flex h-10.5 sm:h-11 shrink-0 items-center justify-center gap-1.5 rounded-[12px] bg-[#06452E] px-3.5 sm:px-5 text-[11px] sm:text-[12.5px] font-bold uppercase tracking-wide text-white shadow-sm transition whitespace-nowrap font-sans ${
                  isCheckoutBlocked
                    ? "opacity-60 cursor-not-allowed"
                    : "hover:bg-[#043824] active:scale-95"
                }`}
              >
                <span>{isCartMutating ? "UPDATING..." : "PROCEED TO CHECKOUT"}</span>
                <span className="text-[13px] sm:text-[14px]" aria-hidden="true">
                  &rarr;
                </span>
              </a>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
