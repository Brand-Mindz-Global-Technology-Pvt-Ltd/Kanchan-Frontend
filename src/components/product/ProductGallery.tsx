import { useState, useEffect, useMemo } from "react";
import { useShop } from "../../context/ShopContext";
import { getCustomerToken } from "../../services/customerAuth";
import { resolveProductImage, type BackendProduct } from "../../services/productApi";
import ProductImage from "./ProductImage";

const LEGACY_MOCK_IMAGE_PATTERN =
  /(?:^|\/)src\/assets\/products\/img-[1-5]\.png(?:$|\?)|(?:^|\/)assets\/products\/img-[1-5](?:-[a-z0-9]+)?\.png(?:$|\?)|^img-[1-5]\.png$/i;

function isLegacyMockProductImage(rawPath: string): boolean {
  const normalized = rawPath.trim().toLowerCase();
  if (!normalized) return true;
  return LEGACY_MOCK_IMAGE_PATTERN.test(normalized);
}

function resolveDatabaseGalleryImage(rawPath: unknown): string | null {
  if (typeof rawPath !== "string") return null;
  const trimmed = rawPath.trim();
  if (!trimmed || isLegacyMockProductImage(trimmed)) {
    return null;
  }

  if (
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("data:") ||
    trimmed.startsWith("blob:") ||
    trimmed.startsWith("/uploads/") ||
    trimmed.startsWith("uploads/")
  ) {
    return resolveProductImage(trimmed);
  }

  return trimmed.startsWith("/") ? trimmed : null;
}

function NeutralGalleryPlaceholder({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className="flex h-full w-full flex-col items-center justify-center bg-[#F7F7F2] text-[#7A8C80]"
      aria-hidden="true"
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={compact ? "h-6 w-6" : "h-12 w-12"}
      >
        <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z" />
        <path d="M2 21c0-3 1.85-5.36 5.08-6" />
      </svg>
      {!compact && (
        <span className="mt-2 text-xs font-medium text-[#7A8C80]">
          Product image unavailable
        </span>
      )}
    </div>
  );
}

export interface ProductGalleryProps {
  product?: BackendProduct;
}

export default function ProductGallery({ product }: ProductGalleryProps = {}) {
  const { selectedProduct, isProductWishlisted, toggleWishlist, navigateTo } = useShop();
  const productName = product ? product.name : selectedProduct.name;
  const productBadge = product ? product.badge : selectedProduct.badge;
  const productBadgeBg = (product ? product.badgeBg : selectedProduct.badgeBg) || "#06452E";

  const currentProductId = product?.id || selectedProduct.id;
  const isWishlisted = isProductWishlisted(currentProductId);

  const handleWishlistClick = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const token = getCustomerToken();
    if (!token) {
      navigateTo("/login");
      return;
    }
    const targetProduct = product || selectedProduct;
    await toggleWishlist(targetProduct);
  };

  // Derive all unique, valid database image URLs with primary product.image always first
  const galleryImages: string[] = useMemo(() => {
    const resolved: string[] = [];
    const seen = new Set<string>();

    const appendIfValid = (raw: unknown) => {
      const resolvedUrl = resolveDatabaseGalleryImage(raw);
      if (resolvedUrl && !seen.has(resolvedUrl)) {
        seen.add(resolvedUrl);
        resolved.push(resolvedUrl);
      }
    };

    if (product) {
      // 1. Always prioritize primary product.image first
      appendIfValid(product.image);

      // 2. Append remaining valid images from product.images without duplicates
      let rawImages: unknown = product.images;
      if (typeof rawImages === "string") {
        try {
          rawImages = JSON.parse(rawImages);
        } catch {
          rawImages = undefined;
        }
      }

      if (Array.isArray(rawImages)) {
        for (const item of rawImages) {
          appendIfValid(item);
        }
      }
    } else {
      appendIfValid(selectedProduct.image);
    }

    return resolved;
  }, [product, selectedProduct.image]);

  const primaryImage = galleryImages[0] || "";

  const [activeImage, setActiveImage] = useState<string>(primaryImage);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [isZoomed, setIsZoomed] = useState<boolean>(false);

  // When switching products or when gallery images change, reset to primary image, error map, and zoom
  useEffect(() => {
    setActiveImage(primaryImage);
    setFailedImages({});
    setIsZoomed(false);
  }, [product?.id, primaryImage]);

  const markImageFailed = (src: string) => {
    if (!src) return;
    setFailedImages((prev) => (prev[src] ? prev : { ...prev, [src]: true }));
  };

  const hasRenderableActiveImage = Boolean(activeImage) && !failedImages[activeImage];

  // Thumbnails: exactly matches available images (1 for 1, 2 for 2, 4 for 4, etc. No duplicates)
  const thumbnails = galleryImages.map((src, idx) => ({
    id: `thumb-${product?.id || "prod"}-${idx}-${src}`,
    src,
    label: `${productName} - View ${idx + 1}`,
  }));

  return (
    <div className="flex w-full max-w-[480px] flex-col gap-4">
      {/* Main Image Container */}
      <div className="relative aspect-[4/4.2] w-full overflow-hidden rounded-[24px] border border-[#E6EADF] bg-[#F7F7F2] shadow-[0_4px_20px_rgba(20,56,38,0.06)]">
        {/* Main Product Image or Neutral Placeholder */}
        {hasRenderableActiveImage ? (
          <ProductImage
            src={activeImage}
            alt={`${productName} in nursery pot`}
            className={`h-full w-full object-cover object-center transition-transform duration-300 ${
              isZoomed ? "scale-125 cursor-zoom-out" : "hover:scale-105 cursor-zoom-in"
            }`}
            onClick={() => setIsZoomed((prev) => !prev)}
            onError={() => {
              markImageFailed(activeImage);
              setIsZoomed(false);
            }}
          />
        ) : (
          <NeutralGalleryPlaceholder />
        )}

        {/* Product Badge (top-left) */}
        {productBadge && (
          <span
            className="absolute left-3.5 top-3.5 z-10 inline-flex items-center rounded-full px-3.5 py-1 text-[11px] font-semibold tracking-wide text-white shadow-sm sm:left-4 sm:top-4 sm:text-[12px]"
            style={{ backgroundColor: productBadgeBg }}
          >
            {productBadge}
          </span>
        )}

        {/* Wishlist Button (top-right) */}
        <button
          type="button"
          onClick={handleWishlistClick}
          aria-label={isWishlisted ? "Remove from wishlist" : "Add to wishlist"}
          className="absolute right-3.5 top-3.5 z-10 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-white shadow-[0px_2px_10px_rgba(0,0,0,0.12)] transition-transform duration-200 hover:scale-110 active:scale-90 sm:right-4 sm:top-4 sm:h-10 sm:w-10"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill={isWishlisted ? "#D94F4F" : "none"}
            stroke={isWishlisted ? "#D94F4F" : "#D94F4F"}
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="h-4 w-4 sm:h-4.5 sm:w-4.5"
          >
            <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
          </svg>
        </button>

        {/* Zoom Indicator (bottom-right) */}
        {hasRenderableActiveImage && (
          <button
            type="button"
            onClick={() => setIsZoomed((prev) => !prev)}
            className="absolute bottom-3.5 right-3.5 z-10 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white/90 text-[#18382B] shadow-sm backdrop-blur-xs transition hover:bg-white"
            title={isZoomed ? "Zoom out" : "Zoom in"}
            aria-label="Toggle zoom"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-4 w-4"
            >
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.3-4.3" />
              <path d="M11 8v6M8 11h6" />
            </svg>
          </button>
        )}
      </div>

      {/* Thumbnail Switchers: Exactly matches available product images (1, 2, 4, etc.) */}
      {thumbnails.length > 0 && (
        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
          {thumbnails.map((thumb) => {
            const isSelected = activeImage === thumb.src;
            const isThumbFailed = Boolean(failedImages[thumb.src]);
            return (
              <button
                key={thumb.id}
                type="button"
                onClick={() => {
                  setActiveImage(thumb.src);
                  setIsZoomed(false);
                }}
                className={`relative h-20 w-20 cursor-pointer overflow-hidden rounded-[14px] border-2 bg-[#F7F7F2] transition-all sm:h-22 sm:w-22 ${
                  isSelected
                    ? "border-[#06452E] shadow-sm ring-2 ring-[#06452E]/25"
                    : "border-[#E6EADF] opacity-75 hover:opacity-100 hover:border-[#CCD8C4]"
                }`}
                aria-label={thumb.label}
              >
                {isThumbFailed ? (
                  <NeutralGalleryPlaceholder compact />
                ) : (
                  <ProductImage
                    src={thumb.src}
                    alt={thumb.label}
                    className="h-full w-full object-cover object-center"
                    onError={() => markImageFailed(thumb.src)}
                  />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
