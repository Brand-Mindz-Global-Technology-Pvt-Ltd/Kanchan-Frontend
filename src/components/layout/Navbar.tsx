import { useEffect, useMemo, useRef, useState } from "react";
import { useShop } from "../../context/ShopContext";
import kanchanLogo from "../../assets/kanchan-logo.png";
import { getProductsApi, resolveProductImage, type BackendProduct } from "../../services/productApi";

type NavbarLink = {
  name: string;
  href: string;
  disabled?: boolean;
};

function Navbar() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [products, setProducts] = useState<BackendProduct[]>([]);
  const [isProductsLoading, setIsProductsLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [activeSearchIndex, setActiveSearchIndex] = useState(-1);
  const [hasLoadedProducts, setHasLoadedProducts] = useState(false);
  const searchContainerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const { totalCount, selectProductAndNavigate } = useShop();
  const currentPath = typeof window !== "undefined" ? window.location.pathname : "/";
  const filteredProducts = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    if (!term) return [];
    return products.filter((product) => product.name.toLowerCase().includes(term)).slice(0, 8);
  }, [products, searchTerm]);

  useEffect(() => {
    if (isSearchOpen) searchInputRef.current?.focus();
  }, [isSearchOpen]);

  useEffect(() => {
    if (!isSearchOpen) return;
    const handleOutsidePointer = (event: PointerEvent) => {
      if (!searchContainerRef.current?.contains(event.target as Node)) {
        setIsSearchOpen(false);
        setActiveSearchIndex(-1);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsSearchOpen(false);
        setActiveSearchIndex(-1);
      }
    };
    document.addEventListener("pointerdown", handleOutsidePointer);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("pointerdown", handleOutsidePointer);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [isSearchOpen]);

  const openSearch = async () => {
    setIsSearchOpen(true);
    setSearchError(null);
    if (hasLoadedProducts || isProductsLoading) return;
    setIsProductsLoading(true);
    try {
      setProducts(await getProductsApi());
      setHasLoadedProducts(true);
    } catch (error: unknown) {
      setSearchError(error instanceof Error ? error.message : "Unable to load products");
    } finally {
      setIsProductsLoading(false);
    }
  };

  const closeSearch = () => {
    setIsSearchOpen(false);
    setSearchTerm("");
    setActiveSearchIndex(-1);
  };

  const selectSearchProduct = (product: BackendProduct) => {
    closeSearch();
    selectProductAndNavigate(product.id);
  };

  const handleSearchKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape") {
      closeSearch();
      return;
    }
    if (!filteredProducts.length) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveSearchIndex((current) => (current + 1) % filteredProducts.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveSearchIndex((current) => (current <= 0 ? filteredProducts.length - 1 : current - 1));
    } else if (event.key === "Enter" && activeSearchIndex >= 0) {
      event.preventDefault();
      const product = filteredProducts[activeSearchIndex];
      if (product) selectSearchProduct(product);
    }
  };
  const links: NavbarLink[] = [
    { name: "Home", href: "/" },
    { name: "Plants", href: "/plants" },
    { name: "About", href: "/about" },
    { name: "Contact", href: "/contact" },
  ];

  return (
    <header className="sticky top-0 z-50 isolate w-full border-b border-green-100 bg-white">
      <style>{`
        .kanchan-mobile-menu-toggle,
        .kanchan-mobile-navigation {
          display: none;
        }

        @media (width < 48rem) {
          .kanchan-mobile-menu-toggle {
            display: flex;
          }

          .kanchan-mobile-navigation {
            display: block;
          }
        }

        .kanchan-search-panel {
          position: absolute;
          right: 0;
          top: 100%;
          z-index: 1000;
          display: block;
          width: min(370px, calc(100vw - 24px));
          max-width: calc(100vw - 24px);
          overflow-x: hidden;
          opacity: 1 !important;
          visibility: visible !important;
          filter: none !important;
        }

        .kanchan-search-results,
        .kanchan-search-result {
          min-width: 0;
          max-width: 100%;
          overflow-x: hidden;
        }

        .kanchan-search-result {
          display: flex;
          width: 100%;
          align-items: center;
          color: #06452e !important;
          background: #fff !important;
          opacity: 1 !important;
          visibility: visible !important;
          filter: none !important;
        }

        .kanchan-search-result:hover,
        .kanchan-search-result[aria-selected="true"] {
          background: #f0f7ee !important;
        }

        .kanchan-search-result img {
          display: block;
          width: 48px;
          height: 48px;
          flex: 0 0 48px;
          object-fit: cover;
          opacity: 1 !important;
          visibility: visible !important;
        }

        .kanchan-search-result-name,
        .kanchan-search-result-price {
          display: block;
          min-width: 0;
          overflow: hidden;
          color: #06452e !important;
          visibility: visible !important;
          opacity: 1 !important;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .kanchan-search-result-name {
          font-size: 0.875rem;
          font-weight: 600;
        }

        .kanchan-search-result-price {
          margin-top: 0.125rem;
          font-size: 0.875rem;
          font-weight: 700;
        }      `}</style>
      <nav className="relative z-10 mx-auto flex max-w-[1440px] items-center justify-between gap-2 px-3 py-2.5 sm:gap-6 sm:px-6 sm:py-3 lg:px-16">
        {/* Logo */}
        <a
          href="/"
          aria-label="Kanchan Garden Home"
          className="flex min-w-0 items-center gap-2 sm:gap-2.5 transition hover:opacity-90"
        >
          <img
            src={kanchanLogo}
            alt="Kanchan Logo"
            className="h-[40px] sm:h-[50px] w-auto shrink-0 object-contain"
          />
          <span className="truncate font-serif text-[15px] sm:text-[18px] lg:text-[22px] font-bold tracking-tight leading-none text-[#06452E]">
            Kanchan Garden
          </span>
        </a>

        {/* Navigation */}
        <div className="hidden items-center gap-1 rounded-full bg-green-50 p-1 md:flex">
          {links.map((link) => (
            <a
              key={link.name}
              href={link.href}
              aria-disabled={link.disabled ? "true" : undefined}
              tabIndex={link.disabled ? -1 : undefined}
              onClick={(e) => {
                if (link.disabled) {
                  e.preventDefault();
                  e.stopPropagation();
                }
              }}
              title={link.disabled ? `${link.name} is temporarily unavailable` : undefined}
              className={`rounded-full px-4 py-2 text-sm font-medium transition ${
                link.disabled
                  ? "text-[#859689] opacity-65 cursor-not-allowed select-none"
                  : currentPath === link.href
                  ? "bg-green-900 text-white"
                  : "text-green-950 hover:bg-green-100"
              }`}
            >
              {link.name}
            </a>
          ))}
        </div>

        {/* Actions */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-4">
          <a
            href="/plants"
            className="hidden rounded-full bg-green-800 px-5 py-3 text-sm font-semibold text-white shadow-md transition hover:bg-green-900 sm:inline-flex"
          >
            Shop Plants <span className="ml-2">›</span>
          </a>

          <div ref={searchContainerRef} className="relative shrink-0">
            <button type="button" aria-label="Search" aria-expanded={isSearchOpen} onClick={() => void openSearch()} className="p-1 text-green-950 hover:text-green-700 cursor-pointer sm:p-0">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="h-4.5 w-4.5 sm:h-5 sm:w-5">
                <circle cx="10.8" cy="10.8" r="6.5" />
                <path d="m16 16 4 4" />
              </svg>
            </button>
            {isSearchOpen && (
              <div onPointerDown={(event) => event.stopPropagation()} className="kanchan-search-panel mt-3 min-w-0 rounded-2xl border border-[#D6DAD6] bg-white p-3 shadow-[0_12px_30px_rgba(6,69,46,0.16)]">
                <div className="flex items-center gap-2 rounded-xl border border-[#CFE0CE] bg-white px-3 py-2 focus-within:border-[#06452E] focus-within:ring-2 focus-within:ring-[#E4F0E1]">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4 shrink-0 text-[#06452E]" aria-hidden="true">
                    <circle cx="10.8" cy="10.8" r="6.5" />
                    <path d="m16 16 4 4" />
                  </svg>
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={searchTerm}
                    onChange={(event) => {
                      setSearchTerm(event.target.value);
                      setActiveSearchIndex(-1);
                    }}
                    onKeyDown={handleSearchKeyDown}
                    placeholder="Search products..."
                    aria-label="Search products"
                    autoComplete="off"
                    className="min-w-0 flex-1 bg-transparent text-sm text-[#18382B] outline-none placeholder:text-[#8A9B8D]"
                  />
                  <button type="button" aria-label="Close search" onClick={closeSearch} className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[#6E8173] transition hover:bg-[#EEF6EC] hover:text-[#06452E]">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4" aria-hidden="true">
                      <path d="m6 6 12 12M18 6 6 18" />
                    </svg>
                  </button>
                </div>
                <div className="kanchan-search-results mt-2 rounded-xl">
                  {isProductsLoading ? (
                    <p className="px-2 py-3 text-sm text-[#5E7163]">Loading products...</p>
                  ) : searchError ? (
                    <p className="px-2 py-3 text-sm text-red-600">{searchError}</p>
                  ) : searchTerm.trim() && filteredProducts.length === 0 ? (
                    <p className="px-2 py-3 text-sm text-[#5E7163]">No products found</p>
                  ) : searchTerm.trim() ? (
                    <div role="listbox" aria-label="Product search results" style={{ maxHeight: "min(60vh, 420px)", overflowY: "auto", overflowX: "hidden" }}>
                      {filteredProducts.map((product, index) => (
                        <button
                          key={product.id}
                          type="button"
                          role="option"
                          aria-selected={activeSearchIndex === index}
                          onClick={() => selectSearchProduct(product)}
                          style={{
                            display: "flex",
                            width: "100%",
                            minWidth: 0,
                            alignItems: "center",
                            gap: "12px",
                            padding: "8px",
                            border: 0,
                            borderRadius: "12px",
                            background: activeSearchIndex === index ? "#F0F7EE" : "#FFFFFF",
                            color: "#06452E",
                            textAlign: "left",
                            cursor: "pointer",
                            opacity: 1,
                            visibility: "visible",
                          }}
                        >
                          <span style={{ position: "relative", display: "block", width: "48px", height: "48px", flex: "0 0 48px", overflow: "hidden", borderRadius: "8px", background: "#F0F5EB" }}>
                            <img
                              src={resolveProductImage(product.image)}
                              alt=""
                              onError={(event) => { event.currentTarget.style.display = "none"; }}
                              style={{ display: "block", width: "48px", height: "48px", objectFit: "cover" }}
                            />
                          </span>
                          <span style={{ display: "block", minWidth: 0, flex: "1 1 auto", color: "#06452E", opacity: 1, visibility: "visible" }}>
                            <span style={{ display: "block", overflow: "hidden", color: "#06452E", fontSize: "14px", fontWeight: 600, lineHeight: 1.35, textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{product.name}</span>
                            <span style={{ display: "block", marginTop: "2px", overflow: "hidden", color: "#06452E", fontSize: "14px", fontWeight: 700, lineHeight: 1.35, textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{product.price}</span>
                          </span>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className="px-2 py-3 text-sm text-[#5E7163]">Type a product name to search</p>
                  )}
                </div>
              </div>
            )}
          </div>
          <a href="/wishlist" aria-label="Wishlist" className="p-1 sm:p-0 text-green-950 hover:text-green-700">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="h-4.5 w-4.5 sm:h-5 sm:w-5">
              <path d="M20.8 8.8c0 5.2-8.8 10-8.8 10S3.2 14 3.2 8.8A4.5 4.5 0 0 1 12 6.5a4.5 4.5 0 0 1 8.8 2.3Z" />
            </svg>
          </a>

          <a
            href="/cart"
            aria-label="Shopping bag"
            className="relative p-1 sm:p-0 text-green-950 hover:text-green-700"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="h-4.5 w-4.5 sm:h-5 sm:w-5">
              <path d="M5 8h14l1 13H4L5 8Z" />
              <path d="M9 9V6a3 3 0 0 1 6 0v3" />
            </svg>
            {totalCount > 0 && (
              <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#06452E] px-1 text-[9.5px] font-bold text-white shadow-2xs sm:-top-1.5 sm:-right-2 sm:text-[10px]">
                {totalCount}
              </span>
            )}
          </a>

          <a href="/profile" aria-label="Account Profile" className="hidden text-green-950 hover:text-green-700 sm:block">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="h-5 w-5">
              <circle cx="12" cy="8" r="3.5" />
              <path d="M5 21v-2a7 7 0 0 1 14 0v2" />
            </svg>
          </a>

          <button
            type="button"
            aria-label={isMobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={isMobileMenuOpen}
            aria-controls="mobile-navigation"
            onClick={() => setIsMobileMenuOpen((isOpen) => !isOpen)}
            className="kanchan-mobile-menu-toggle h-8.5 w-8.5 sm:h-10 sm:w-10 items-center justify-center rounded-md text-green-950 hover:bg-green-50 hover:text-green-700 cursor-pointer"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="h-5.5 w-5.5 sm:h-6 sm:w-6" aria-hidden="true">
              {isMobileMenuOpen ? (
                <path d="m6 6 12 12M18 6 6 18" />
              ) : (
                <path d="M4 6h16M4 12h16M4 18h16" />
              )}
            </svg>
          </button>
        </div>
      </nav>

      {isMobileMenuOpen && (
        <nav
          id="mobile-navigation"
          aria-label="Mobile navigation"
          className="kanchan-mobile-navigation mx-auto max-w-[1440px] border-t border-green-100 px-6 py-3 lg:px-16"
        >
          <div className="flex flex-col gap-1">
            {links.map((link) => (
              <a
                key={link.name}
                href={link.href}
                aria-disabled={link.disabled ? "true" : undefined}
                tabIndex={link.disabled ? -1 : undefined}
                onClick={(e) => {
                  if (link.disabled) {
                    e.preventDefault();
                    e.stopPropagation();
                    return;
                  }
                  setIsMobileMenuOpen(false);
                }}
                title={link.disabled ? `${link.name} is temporarily unavailable` : undefined}
                className={`rounded-md px-4 py-3 text-sm font-medium transition ${
                  link.disabled
                    ? "text-[#859689] opacity-65 cursor-not-allowed select-none"
                    : currentPath === link.href
                    ? "bg-green-900 text-white"
                    : "text-green-950 hover:bg-green-100"
                }`}
              >
                {link.name}
              </a>
            ))}
            <a
              href="/cart"
              onClick={() => setIsMobileMenuOpen(false)}
              className="flex items-center justify-between rounded-md px-4 py-3 text-sm font-medium text-green-950 hover:bg-green-100"
            >
              <span>Shopping Bag</span>
              {totalCount > 0 && (
                <span className="rounded-full bg-[#06452E] px-2 py-0.5 text-[11px] font-bold text-white">
                  {totalCount}
                </span>
              )}
            </a>
            <a
              href="/wishlist"
              onClick={() => setIsMobileMenuOpen(false)}
              className="rounded-md px-4 py-3 text-sm font-medium text-green-950 hover:bg-green-100"
            >
              My Wishlist
            </a>
            <a
              href="/profile"
              onClick={() => setIsMobileMenuOpen(false)}
              className="rounded-md px-4 py-3 text-sm font-medium text-green-950 hover:bg-green-100"
            >
              My Profile
            </a>
          </div>
        </nav>
      )}
    </header>
  );
}

export default Navbar;
