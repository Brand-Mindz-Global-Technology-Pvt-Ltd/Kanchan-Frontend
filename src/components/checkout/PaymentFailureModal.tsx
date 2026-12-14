import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

interface PaymentFailureModalProps {
  isOpen: boolean;
}

export default function PaymentFailureModal({ isOpen }: PaymentFailureModalProps) {
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
    return () => setIsMounted(false);
  }, []);

  if (!isMounted || !isOpen) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/30 backdrop-blur-md px-4 py-6"
      role="presentation"
    >
      <section
        aria-modal="true"
        aria-labelledby="payment-failure-title"
        aria-describedby="payment-failure-description"
        className="w-full max-w-[390px] rounded-[24px] bg-white px-6 py-8 text-center shadow-[0_18px_60px_rgba(16,37,27,0.2)] sm:px-10 sm:py-10"
        role="dialog"
      >
        <div
          className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#FDECEC] text-[#B42318] sm:h-[72px] sm:w-[72px]"
          aria-hidden="true"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" className="h-8 w-8 sm:h-9 sm:w-9">
            <circle cx="12" cy="12" r="9" />
            <path strokeLinecap="round" d="m9 9 6 6m0-6-6 6" />
          </svg>
        </div>
        <h2 id="payment-failure-title" className="mt-5 text-[21px] font-bold tracking-tight text-[#18382B] sm:text-[23px]">
          Payment Failed!
        </h2>
        <p id="payment-failure-description" className="mt-2 text-[13px] text-[#68786D] sm:text-[14px]">
          Redirecting to home page...
        </p>
      </section>
    </div>,
    document.body
  );
}