import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

export interface OrderSuccessModalProps {
  isOpen: boolean;
  orderId: string;
  onClose: () => void;
  onViewOrders?: () => void;
  totalAmount?: number;
  itemCount?: number;
  isViewOrderDisabled?: boolean;
}

export default function OrderSuccessModal({
  isOpen,
  onClose,
  onViewOrders,
  isViewOrderDisabled = false,
}: OrderSuccessModalProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };

    const originalOverflow = document.body.style.overflow;
    const originalPaddingRight = document.body.style.paddingRight;
    const scrollBarWidth = window.innerWidth - document.documentElement.clientWidth;

    window.addEventListener("keydown", handleKeyDown);
    document.body.style.overflow = "hidden";
    if (scrollBarWidth > 0) {
      document.body.style.paddingRight = `${scrollBarWidth}px`;
    }

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = originalOverflow;
      document.body.style.paddingRight = originalPaddingRight;
    };
  }, [isOpen, onClose]);

  if (!mounted || !isOpen) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/30 backdrop-blur-md px-4 py-6"
      role="presentation"
      onClick={onClose}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="order-success-title"
        className="w-full max-w-[360px] rounded-2xl bg-white px-6 py-8 text-center shadow-[0_18px_45px_rgba(20,56,38,0.2)] sm:px-8 sm:py-9"
        onClick={(event) => event.stopPropagation()}
      >
        <div
          className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#E5F3E8] text-[#1B6E32]"
          aria-hidden="true"
        >
          <svg
            className="h-9 w-9"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="m5 12 4 4L19 6" />
          </svg>
        </div>

        <h2
          id="order-success-title"
          className="mt-5 text-xl font-bold tracking-tight text-[#143826] sm:text-2xl"
        >
          Your Order is Successful!
        </h2>

        <button
          type="button"
          disabled={isViewOrderDisabled}
          aria-disabled={isViewOrderDisabled ? "true" : undefined}
          onClick={onViewOrders}
          className="mt-7 inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-[#06452E] px-5 py-3 text-sm font-bold text-white shadow-[0_5px_14px_rgba(6,69,46,0.22)] transition-colors hover:bg-[#043623] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B6E32] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-[#06452E]/55"
        >
          View Order
        </button>
      </section>
    </div>,
    document.body
  );
}