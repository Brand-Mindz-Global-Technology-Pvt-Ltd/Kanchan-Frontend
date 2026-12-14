import { useState } from "react";
import { useShop } from "../../context/ShopContext";
import { getCustomerToken } from "../../services/customerAuth";
import ProductImage from "../product/ProductImage";

export type Product = {
  id: string;
  name: string;
  subtitle: string;
  originalPrice: string;
  price: string;
  rating: number;
  reviewCount?: number;
  badge: string;
  badgeBg?: string;
  image: string;
  category?: string;
  stock?: number;
  light?: string;
  description?: string;
};

export type ProductCardProps = {
  product: Product;
  onAddToCart?: (product: Product) => void;
  onToggleWishlist?: (product: Product, isWishlisted: boolean) => void;
  whiteAddButton?: boolean;
};

function ProductCard({
  product,
  onAddToCart,
  onToggleWishlist,
  whiteAddButton = false,
}: ProductCardProps) {
  const { selectProductAndNavigate, addToCart, isProductWishlisted, toggleWishlist, navigateTo } = useShop();
  const wishlisted = isProductWishlisted(product.id);
  const [isAdded, setIsAdded] = useState(false);

  const isOutOfStock = typeof product.stock === "number" && product.stock <= 0;
  const isLowStock = typeof product.stock === "number" && product.stock > 0 && product.stock <= 10;

  // Calculate discount percentage if original price > selling price
  const numericPrice = parseInt(product.price.replace(/[^\d]/g, ""), 10) || 0;
  const numericOriginal = parseInt(product.originalPrice.replace(/[^\d]/g, ""), 10) || 0;
  const discountPercent =
    numericOriginal > numericPrice
      ? Math.round(((numericOriginal - numericPrice) / numericOriginal) * 100)
      : 0;

  const handleWishlist = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const token = getCustomerToken();
    if (!token) {
      navigateTo("/login");
      return;
    }
    const nextState = await toggleWishlist({ ...product, price: numericPrice, originalPrice: numericOriginal });
    onToggleWishlist?.(product, nextState);
  };

  const handleAddToCart = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (isOutOfStock) return;
    setIsAdded(true);

    // Parse numeric price from string e.g. "Ã¢â€šÂ¹899" -> 899
    const priceNum = numericPrice || 549;
    const origPriceNum = numericOriginal || priceNum;

    addToCart({
      id: product.id,
      name: product.name,
      variant: 'Medium (6" grower pot)',
      potType: "Grower Nursery Pot",
      price: priceNum,
      originalPrice: origPriceNum,
      quantity: 1,
      image: product.image,
    });

    onAddToCart?.(product);
    setTimeout(() => {
      setIsAdded(false);
    }, 1500);
  };

  const handleProductClick = (e: React.MouseEvent) => {
    e.preventDefault();
    selectProductAndNavigate(product.id);
  };

  return (
    <article
      data-reveal-card
      className="group relative flex h-full min-w-0 flex-col rounded-[20px] border border-[#E6E9DF] bg-white p-2.5 shadow-[0px_8px_24px_0px_#1A432412] transition-all duration-300 hover:-translate-y-1 hover:shadow-[0px_14px_32px_0px_#1A43241A] sm:p-4"
    >
      {/* Product Image Link Container */}
      <a
        href={`/product-details?id=${product.id}`}
        onClick={handleProductClick}
        className="relative aspect-[4/5] sm:aspect-square w-full overflow-hidden rounded-[14px] bg-[#F7F7F2] block cursor-pointer"
        aria-label={`View details for ${product.name}`}
      >
        <ProductImage
          src={product.image}
          alt={product.name}
          loading="lazy"
          className="h-full w-full object-cover object-center transition-transform duration-500 group-hover:scale-105"
        />

        {/* Badge */}
        {product.badge && (
          <span
            className="absolute left-2.5 top-2.5 z-10 inline-flex items-center rounded-full px-2.5 py-1 text-[10px] font-semibold tracking-wide text-white shadow-sm sm:left-3 sm:top-3 sm:px-3 sm:text-[11px]"
            style={{ backgroundColor: product.badgeBg || "#06452E" }}
          >
            {product.badge}
          </span>
        )}

        {/* Wishlist Button */}
        <button
          type="button"
          onClick={handleWishlist}
          aria-label={wishlisted ? "Remove from wishlist" : "Add to wishlist"}
          className="absolute right-2.5 top-2.5 z-20 flex h-7 w-7 items-center justify-center rounded-full bg-white shadow-[0px_2px_8px_rgba(0,0,0,0.12)] transition-transform duration-200 hover:scale-110 active:scale-90 sm:right-3 sm:top-3 sm:h-8 sm:w-8 cursor-pointer"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill={wishlisted ? "#D94F4F" : "none"}
            stroke={wishlisted ? "#D94F4F" : "#D94F4F"}
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="h-4 w-4 transition-colors duration-200"
          >
            <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
          </svg>
        </button>
      </a>

      {/* Product Details */}
      <div className="flex flex-1 flex-col pt-3">
        {/* Rating and Availability Row */}
        <div className="flex items-center justify-between gap-1">
          <div className="flex items-center gap-1">
            {product.rating > 0 ? (
            <>
            <div className="flex items-center text-[#FBBF24]">
              {[...Array(5)].map((_, i) => (
                <svg
                  key={i}
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 20 20"
                  fill="currentColor"
                  className="h-3.5 w-3.5"
                  aria-hidden="true"
                >
                  <path
                    fillRule="evenodd"
                    d="M10.868 2.884c-.321-.772-1.415-.772-1.736 0l-1.83 4.401-4.753.381c-.833.067-1.171 1.107-.536 1.651l3.62 3.102-1.106 4.637c-.194.813.691 1.456 1.405 1.02L10 15.591l4.069 2.485c.713.436 1.598-.207 1.404-1.02l-1.106-4.637 3.62-3.102c.635-.544.297-1.584-.536-1.65l-4.752-.382-1.831-4.401Z"
                    clipRule="evenodd"
                  />
                </svg>
              ))}
            </div>
            <span className="text-[12px] font-medium text-[#6B7280]">
              ({product.rating.toFixed(1)})
            </span>
            </>
            ) : <span className="text-[12px] font-medium text-[#718073]">Not rated</span>}
          </div>

          {/* Stock / Availability Status */}
          {product.stock !== undefined && (
            <span
              className={`inline-flex items-center gap-1 text-[10.5px] sm:text-[11px] font-medium ${
                isOutOfStock
                  ? "text-[#C62828]"
                  : isLowStock
                  ? "text-[#D97706]"
                  : "text-[#1A7D4E]"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  isOutOfStock
                    ? "bg-[#C62828]"
                    : isLowStock
                    ? "bg-[#D97706]"
                    : "bg-[#1A7D4E]"
                }`}
              />
              {isOutOfStock
                ? "Out of Stock"
                : isLowStock
                ? `Only ${product.stock} left`
                : "In Stock"}
            </span>
          )}
        </div>

        {/* Category Tag */}
        {product.category && (
          <span className="mt-1.5 block text-[10px] font-bold uppercase tracking-wider text-[#3B6F45] sm:text-[11px]">
            {product.category}
          </span>
        )}

        {/* Title Link */}
        <a
          href={`/product-details?id=${product.id}`}
          onClick={handleProductClick}
          className="mt-0.5 block cursor-pointer transition hover:text-[#06452E]"
        >
          <h3 className="text-[15px] font-bold leading-snug text-[#1B3B2F] sm:text-[16px]">
            {product.name}
          </h3>
        </a>

        {/* Subtitle */}
        {product.subtitle && (
          <p className="mt-0.5 text-[12px] leading-normal text-[#6B7280]">
            {product.subtitle}
          </p>
        )}

        {/* Price & Add Button Row */}
        <div className="mt-auto flex items-end justify-between gap-2 pt-3.5">
          <div className="flex flex-col">
            <div className="flex items-center gap-1.5">
              {numericOriginal > numericPrice && (
                <span className="text-[11px] text-[#9CA3AF] line-through leading-none sm:text-[12px]">
                  {product.originalPrice}
                </span>
              )}
              {discountPercent > 0 && (
                <span className="rounded bg-[#E8F5E9] px-1.5 py-0.5 text-[9px] font-bold text-[#185E28]">
                  {discountPercent}% OFF
                </span>
              )}
            </div>
            <span className="mt-1 text-[16px] font-bold leading-tight text-[#1B3B2F] sm:text-[19px]">
              {product.price}
            </span>
          </div>

          <button
            type="button"
            disabled={isOutOfStock}
            onClick={handleAddToCart}
            className={`flex items-center gap-1 rounded-[10px] px-2.5 py-1.5 text-[11px] font-semibold shadow-sm transition-all duration-200 cursor-pointer sm:gap-1.5 sm:px-3.5 sm:text-[12px] ${
              isOutOfStock
                ? "bg-[#E5E7EB] text-[#9CA3AF] cursor-not-allowed shadow-none"
                : whiteAddButton
                ? isAdded
                  ? "plants-add-btn is-added border border-[#06452E] bg-[#06452E] text-white"
                  : "plants-add-btn border border-[#06452E] bg-[#06452E] text-white hover:bg-[#043824] hover:border-[#043824]"
                : isAdded
                  ? "bg-[#183B2B] text-white active:scale-95"
                  : "bg-[#06452E] text-white hover:bg-[#043322] active:scale-95"
            }`}
          >
            {!isOutOfStock && (
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-3.5 w-3.5"
              >
                <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
                <path d="M3 6h18" />
                <path d="M16 10a4 4 0 0 1-8 0" />
              </svg>
            )}
            <span className={whiteAddButton && !isOutOfStock ? "text-white" : ""}>
              {isOutOfStock ? "Sold Out" : isAdded ? "Added" : "Add"}
            </span>
          </button>
        </div>
      </div>
    </article>
  );
}

export default ProductCard;
