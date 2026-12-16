import { useState, useMemo, useEffect, useCallback, useRef } from "react";
import HeroBanner from "../components/ui/HeroBanner";
import ProductCard, { type Product } from "../components/home/ProductCard";
import WhyChooseKanchan from "../components/home/ChooseKanchan";
import GreenCommunity from "../components/about/GreenCommunity";
import AboutFaq from "../components/about/AboutFaq";
import AboutEdgeLeaves from "../components/about/AboutEdgeLeaves";
import { HOME_CATEGORIES } from "../components/home/OurCategories";
import { useScrollReveal } from "../hooks/useScrollReveal";
import {
  getProductsApi,
  resolveProductImage,
  type BackendProduct,
} from "../services/productApi";

interface PlantCatalogItem extends Product {
  categories: string[];
  category: string;
  light: "low" | "indirect" | "bright";
  priceNumeric: number;
}

function mapBackendProductToCatalogItem(p: BackendProduct): PlantCatalogItem {
  const rawCat = (p.category || "").toLowerCase().trim();
  const rawLight = (p.light || "").toLowerCase().trim();

  let light: "low" | "indirect" | "bright" = "indirect";
  if (rawLight.includes("low")) light = "low";
  else if (rawLight.includes("bright") || rawLight.includes("sun")) light = "bright";

  // Build categories list for flexible filtering
  const catSet = new Set<string>(["all"]);
  if (rawCat) {
    catSet.add(rawCat);
    if (rawCat.includes("indoor")) catSet.add("indoor");
    if (rawCat.includes("outdoor")) catSet.add("outdoor");
    if (rawCat.includes("flower")) catSet.add("flowering");
    if (rawCat.includes("succulent") || rawCat.includes("cactus")) catSet.add("succulents");
    if (rawCat.includes("low-maintenance") || rawCat.includes("easy") || rawCat.includes("snake")) catSet.add("low-maintenance");
    if (rawCat.includes("air") || rawCat.includes("purif")) catSet.add("air-purifying");
    if (rawCat.includes("tropical")) catSet.add("tropical");
    if (rawCat.includes("low-light") || light === "low") catSet.add("low-light");
  }

  const nameLower = (p.name || "").toLowerCase();
  if (nameLower.includes("monstera")) {
    catSet.add("indoor");
    catSet.add("tropical");
    catSet.add("low-maintenance");
  } else if (nameLower.includes("snake")) {
    catSet.add("indoor");
    catSet.add("low-maintenance");
    catSet.add("succulents");
    catSet.add("low-light");
  } else if (nameLower.includes("lily")) {
    catSet.add("indoor");
    catSet.add("flowering");
  } else if (nameLower.includes("palm") || nameLower.includes("areca")) {
    catSet.add("indoor");
    catSet.add("outdoor");
    catSet.add("air-purifying");
  }

  const numPrice =
    typeof p.priceNumeric === "number" && !isNaN(p.priceNumeric)
      ? p.priceNumeric
      : parseFloat(String(p.price).replace(/[^\d.]/g, "")) || 0;

  return {
    id: p.id,
    name: p.name,
    subtitle: p.subtitle || "",
    badge: p.badge || "",
    badgeBg: p.badgeBg,
    price: p.price || `₹${numPrice}`,
    priceNumeric: numPrice,
    rating:
      typeof p.rating === "number" && Number.isFinite(p.rating)
        ? p.rating
        : 0,
    image: resolveProductImage(p.image),
    stock: typeof p.stock === "number" ? p.stock : undefined,
    category: (p.category || "").trim(),
    categories: Array.from(catSet),
    light,
  };
}

const PRICE_RANGE_OPTIONS = [
  { id: "under-100", label: "Under ₹100", min: 0, max: 100 },
  { id: "100-499", label: "₹100 – ₹499", min: 100, max: 500 },
  { id: "500-999", label: "₹500 – ₹999", min: 500, max: 1000 },
  { id: "1000-1499", label: "₹1,000 – ₹1,499", min: 1000, max: 1500 },
  { id: "1500-2499", label: "₹1,500 – ₹2,499", min: 1500, max: 2500 },
  { id: "2500-plus", label: "₹2,500 & Above", min: 2500, max: null },
] as const;

const categoryFilters = [
  { id: "all", label: "All Plants" },
  ...HOME_CATEGORIES.map((cat) => ({
    id: cat.id,
    label: cat.title,
  })),
];

const NON_PLANT_HOME_PATTERNS: Record<string, RegExp> = {
  "pots-planters": /\b(pots?\s*&\s*planters?|pots-planters|pots?|planters?|grow\s*bags?)\b/i,
  "seeds-seedlings": /\b(seeds?\s*&\s*seedlings?|seeds-seedlings|seeds?|seedlings?|saplings?)\b/i,
  "soil-growing-medium": /\b(soil\s*&\s*growing\s*medium|soil-growing-medium|soils?|growing\s*medium|cocopeat|coco\s*peat|potting\s*mix|perlite)\b/i,
  "organic-manure-fertilizers": /\b(organic\s*manure\s*&\s*fertilizers?|organic-manure-fertilizers|manure|fertilizers?|compost|vermicompost)\b/i,
  "gardening-tools": /\b(gardening\s*tools?|gardening-tools|tools?|pruners?|trowels?|watering\s*cans?|sprayers?|shears|gloves?)\b/i,
};

const PLANT_LEGACY_CATEGORIES = new Set([
  "indoor & outdoor plants",
  "indoor-outdoor-plants",
  "indoor",
  "outdoor",
  "tropical",
  "flowering",
  "air-purifying",
  "air purifying",
  "low-light",
  "low light",
  "low-maintenance",
  "succulents",
]);

function resolveItemHomeCategoryId(item: PlantCatalogItem): string {
  const rawCategory = (item.category || "").toLowerCase().trim();
  const normalizedSlug = rawCategory.replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

  // 1. Direct match against any of the 6 Home category IDs or labels
  for (const cat of HOME_CATEGORIES) {
    if (rawCategory === cat.title.toLowerCase() || normalizedSlug === cat.id) {
      return cat.id;
    }
  }

  // 2. Match non-plant categories explicitly (word boundaries prevent e.g. "pot" matching "pothos")
  const searchable = `${rawCategory} ${item.name.toLowerCase()}`;
  for (const [homeId, pattern] of Object.entries(NON_PLANT_HOME_PATTERNS)) {
    if (pattern.test(searchable)) {
      return homeId;
    }
  }

  // 3. Legacy plant categories (e.g. Tropical, Outdoor, Air Purifying, Low Light, Flowering)
  const allCats = [rawCategory, ...(item.categories || []).map((c) => c.toLowerCase().trim())];
  if (allCats.some((c) => PLANT_LEGACY_CATEGORIES.has(c))) {
    return "indoor-outdoor-plants";
  }

  return "indoor-outdoor-plants";
}

function matchesCategoryFilter(item: PlantCatalogItem, selectedCategoryIds: string[]): boolean {
  if (selectedCategoryIds.length === 0) return true;
  return selectedCategoryIds.some((categoryId) => resolveItemHomeCategoryId(item) === categoryId);
}

function getInitialCategoriesFromUrl(): string[] {
  if (typeof window === "undefined") return [];
  const param = new URLSearchParams(window.location.search).get("category");
  if (!param) return [];

  const matchedIds = param
    .split(",")
    .map((value) => value.trim().toLowerCase())
    .map((normalized) => {
      const slugified = normalized.replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
      const matched = categoryFilters.find(
        (c) =>
          c.id === normalized ||
          c.id === slugified ||
          c.label.toLowerCase() === normalized
      );
      return matched?.id;
    })
    .filter((id): id is string => Boolean(id && id !== "all"));

  return Array.from(new Set(matchedIds));
}

export default function Plants() {
  const [catalog, setCatalog] = useState<PlantCatalogItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedCategories, setSelectedCategories] = useState<string[]>(() =>
    getInitialCategoriesFromUrl()
  );
  const [selectedPriceRanges, setSelectedPriceRanges] = useState<string[]>([]);
  const [isFilterOpen, setIsFilterOpen] = useState<boolean>(true);
  const isMountedRef = useRef<boolean>(true);
  const productGridRef = useRef<HTMLDivElement | null>(null);
  const collectionSectionRef = useRef<HTMLElement | null>(null);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const productsPerPage = isFilterOpen ? 6 : 8;

  const handlePageChange = useCallback((page: number) => {
    setCurrentPage(page);
    window.requestAnimationFrame(() => {
      productGridRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }, []);

  const updateSelectedCategory = useCallback((nextCategoryId: string) => {
    if (nextCategoryId === "all") {
      setSelectedCategories([]);
      return;
    }
    setSelectedCategories((current) =>
      current.includes(nextCategoryId)
        ? current.filter((id) => id !== nextCategoryId)
        : [...current, nextCategoryId]
    );
  }, []);

  // Keep selected categories synchronized with the URL query parameter.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (selectedCategories.length === 0) {
      url.searchParams.delete("category");
    } else {
      url.searchParams.set("category", selectedCategories.join(","));
    }
    const nextRelativeUrl = `${url.pathname}${url.search}${url.hash}`;
    window.history.replaceState({}, "", nextRelativeUrl);
  }, [selectedCategories]);

  // Keep selected categories synchronized with URL query parameter on browser navigation.
  useEffect(() => {
    const syncFromUrl = () => {
      setSelectedCategories(getInitialCategoriesFromUrl());
    };
    window.addEventListener("popstate", syncFromUrl);
    return () => window.removeEventListener("popstate", syncFromUrl);
  }, []);

  // Fetch live products exclusively from backend database API
  const loadProducts = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await getProductsApi();
      if (!isMountedRef.current) return;
      if (!Array.isArray(data)) {
        throw new Error("Invalid products response from server");
      }
      setCatalog(data.map(mapBackendProductToCatalogItem));
    } catch (err: unknown) {
      if (!isMountedRef.current) return;
      const message =
        err instanceof Error
          ? err.message
          : "Failed to load products from server";
      setCatalog([]);
      setError(message);
    } finally {
      if (isMountedRef.current) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    loadProducts();
    return () => {
      isMountedRef.current = false;
    };
  }, [loadProducts]);

  useScrollReveal(
    `${selectedCategories.join(",")}|${selectedPriceRanges.join(",")}|${catalog.length}|${isLoading}|${error || ""}|${currentPage}|${isFilterOpen}`
  );

  const filteredProducts = useMemo(() => {
    return catalog.filter((item) => {
      // Category filter
      if (!matchesCategoryFilter(item, selectedCategories)) {
        return false;
      }
      if (selectedPriceRanges.length > 0) {
        const matchesSelectedRange = selectedPriceRanges.some((rangeId) => {
          const range = PRICE_RANGE_OPTIONS.find((option) => option.id === rangeId);
          if (!range) return false;
          return item.priceNumeric >= range.min && (range.max === null || item.priceNumeric < range.max);
        });
        if (!matchesSelectedRange) return false;
      }
      return true;
    });
  }, [catalog, selectedCategories, selectedPriceRanges]);

  const totalPages = Math.ceil(filteredProducts.length / productsPerPage);
  const effectivePage = totalPages > 0 ? Math.min(currentPage, totalPages) : 1;
  const paginatedProducts = useMemo(() => {
    const startIndex = (effectivePage - 1) * productsPerPage;
    return filteredProducts.slice(startIndex, startIndex + productsPerPage);
  }, [effectivePage, filteredProducts, productsPerPage]);

  useEffect(() => {
    setCurrentPage(1);
  }, [selectedCategories, selectedPriceRanges, isFilterOpen]);

  useEffect(() => {
    setCurrentPage((page) => (totalPages > 0 ? Math.min(page, totalPages) : 1));
  }, [totalPages]);
  const activeFiltersCount =
    selectedCategories.length +
    (selectedPriceRanges.length > 0 ? 1 : 0);

  const resetFilters = () => {
    setSelectedCategories([]);
    setSelectedPriceRanges([]);
  };

  // Reusable Filter Sidebar Content matching Figma reference exactly
  const renderSidebarContent = () => (
    <div className="space-y-5 rounded-[24px] border border-[#E6EADF] bg-white p-5 shadow-[0_4px_24px_rgba(20,56,38,0.06)]">
      {/* Header with Filters Icon + Clear All */}
      <div className="flex items-center justify-between border-b border-[#F0F3EC] pb-3.5">
        <div className="flex items-center gap-2">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            className="h-4 w-4 text-[#18382B]"
            aria-hidden="true"
          >
            <path d="M4 6h16M7 12h10M10 18h4" />
          </svg>
          <span className="text-[15px] font-bold tracking-tight text-[#18382B]">
            Filters
          </span>
        </div>
        <button
          type="button"
          onClick={resetFilters}
          className="cursor-pointer text-[12px] font-medium text-[#C25E38] transition hover:text-[#9E401E] hover:underline"
        >
          Clear All
        </button>
      </div>

      {/* SECTION 1: CATEGORIES */}
      <div className="border-b border-[#F0F3EC] pb-4">
        <h4 className="mb-3 text-[11px] font-bold uppercase tracking-wider text-[#4D6354]">
          CATEGORIES
        </h4>
        <div className="space-y-2">
          {categoryFilters.map((category) => {
            const isSelected = category.id === "all" ? selectedCategories.length === 0 : selectedCategories.includes(category.id);
            return (
              <button
                key={category.id}
                type="button"
                onClick={() => updateSelectedCategory(category.id)}
                className="group flex w-full cursor-pointer items-center justify-between py-0.5 text-left"
              >
                <div className="flex items-center gap-2.5">
                  <div
                    className={`flex h-4 w-4 items-center justify-center rounded-[4px] border transition ${
                      isSelected
                        ? "border-[#06452E] bg-[#06452E] text-white"
                        : "border-[#C5D0C2] bg-white group-hover:border-[#06452E]"
                    }`}
                  >
                    {isSelected && (
                      <svg
                        viewBox="0 0 20 20"
                        fill="currentColor"
                        className="h-3 w-3"
                      >
                        <path
                          fillRule="evenodd"
                          d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                          clipRule="evenodd"
                        />
                      </svg>
                    )}
                  </div>
                  <span
                    className={`text-[13px] ${
                      isSelected
                        ? "font-semibold text-[#18382B]"
                        : "text-[#4D6354] group-hover:text-[#18382B]"
                    }`}
                  >
                    {category.label}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* SECTION 2: PRICE RANGE */}
      <div className="border-b border-[#F0F3EC] pb-5 pt-1">
        <div className="mb-3 flex items-center justify-between">
          <h4 className="text-[11px] font-bold uppercase tracking-wider text-[#4D6354]">PRICE RANGE</h4>
          {selectedPriceRanges.length > 0 && (
            <button type="button" onClick={() => setSelectedPriceRanges([])} className="text-[11px] font-semibold text-[#06452E] hover:underline">
              Clear Filters
            </button>
          )}
        </div>
        <div className="space-y-3">
          {PRICE_RANGE_OPTIONS.map((range) => {
            const isSelected = selectedPriceRanges.includes(range.id);
            return (
              <label key={range.id} className="flex cursor-pointer items-center gap-2.5 text-[13px] text-[#4D6354]">
                <input
                  type="checkbox"
                  checked={isSelected}
                  onChange={() => setSelectedPriceRanges((current) => isSelected ? current.filter((id) => id !== range.id) : [...current, range.id])}
                  className="h-4 w-4 cursor-pointer accent-[#06452E]"
                />
                <span className={isSelected ? "font-semibold text-[#18382B]" : ""}>{range.label}</span>
              </label>
            );
          })}
        </div>
      </div>
    </div>
  );

  return (
    <div className="w-full text-[#143826]">
      {/* Import serif and sans fonts if not already loaded */}
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,500;0,600;0,700;1,600&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap');
        .font-serif-heading {
          font-family: 'Playfair Display', Georgia, serif;
        }
        .font-body-copy {
          font-family: 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif;
        }

        /* ── Two-Column Layout Container ── */
        .plants-layout-container {
          display: flex;
          flex-direction: column;
          gap: 24px;
          width: 100%;
          align-items: stretch;
        }

        .plants-layout-container.with-sidebar .plants-sidebar-wrapper {
          display: block;
          width: 100%;
        }

        @media (min-width: 768px) {
          .plants-layout-container.with-sidebar {
            flex-direction: row;
            align-items: flex-start;
            gap: 28px;
          }

          .plants-layout-container.with-sidebar .plants-sidebar-wrapper {
            display: block !important;
            width: 260px;
            min-width: 260px;
            max-width: 260px;
            flex-shrink: 0;
          }

          .plants-layout-container.with-sidebar .plants-content-wrapper {
            flex: 1 1 0%;
            min-width: 0;
            width: calc(100% - 288px);
          }
        }

        @media (min-width: 1200px) {
          .plants-layout-container.with-sidebar {
            gap: 32px;
          }

          .plants-layout-container.with-sidebar .plants-sidebar-wrapper {
            width: 280px;
            min-width: 280px;
            max-width: 280px;
          }

          .plants-layout-container.with-sidebar .plants-content-wrapper {
            width: calc(100% - 312px);
          }
        }

        .plants-layout-container.without-sidebar .plants-sidebar-wrapper {
          display: none !important;
        }

        .plants-layout-container.without-sidebar .plants-content-wrapper {
          width: 100% !important;
          flex: 1 1 100%;
        }

        /* ── Plants Product Grid Layout: 3 desktop, 2 tablet, 1 mobile ── */
        .plants-product-grid {
          display: grid;
          grid-template-columns: 1fr;
          gap: 16px;
          justify-items: center;
          width: 100%;
        }
        @media (max-width: 639px) {
          .plants-product-grid > article,
          .plants-product-grid > div,
          .plants-product-grid article {
            max-width: 320px;
            width: 100%;
          }
        }
        @media (min-width: 640px) {
          .plants-product-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 18px;
            justify-items: stretch;
          }
        }
        @media (min-width: 1024px) {
          .plants-layout-container.with-sidebar .plants-product-grid {
            grid-template-columns: repeat(3, minmax(0, 1fr));
            gap: 20px;
          }
          .plants-layout-container.without-sidebar .plants-product-grid {
            grid-template-columns: repeat(4, minmax(0, 1fr));
            gap: 20px;
          }
        }

        /* ── Proportional compact card dimensions in Plants 3-col grid ── */
        .plants-product-grid article[data-reveal-card] {
          padding: 10px 10px 14px;
          border-radius: 16px;
          border-color: #E2E8D8;
          box-shadow: 0 4px 16px rgba(20, 56, 38, 0.05);
          transition: transform 0.3s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.3s cubic-bezier(0.16, 1, 0.3, 1);
          animation: kanchanFadeInUp 0.45s cubic-bezier(0.16, 1, 0.3, 1) both;
        }
        @media (min-width: 640px) {
          .plants-product-grid article[data-reveal-card] {
            padding: 12px 12px 16px;
            border-radius: 18px;
          }
        }
        .plants-product-grid article[data-reveal-card]:hover {
          transform: translateY(-4px);
          box-shadow: 0 12px 28px rgba(20, 56, 38, 0.12);
        }

        /* Proportionate image container height (4:3.3 aspect ratio) */
        .plants-product-grid article[data-reveal-card] > div:first-child {
          aspect-ratio: 4 / 3.3 !important;
          border-radius: 12px;
          background-color: #F4F6F0;
        }
        .plants-product-grid article[data-reveal-card] img {
          object-fit: cover;
          object-position: center;
          transition: transform 0.5s cubic-bezier(0.16, 1, 0.3, 1);
        }
        .plants-product-grid article[data-reveal-card]:hover img {
          transform: scale(1.05);
        }

        /* Balanced typography & spacing */
        .plants-product-grid article[data-reveal-card] h3 {
          font-size: 15px;
          line-height: 1.25;
          margin-top: 6px;
          color: #143826;
        }
        .plants-product-grid article[data-reveal-card] p {
          font-size: 11.5px;
          line-height: 1.4;
          margin-top: 3px;
          color: #5E7163;
          display: -webkit-box;
          -webkit-line-clamp: 2;
          -webkit-box-orient: vertical;
          overflow: hidden;
          min-height: 32px;
        }
        .plants-product-grid article[data-reveal-card] .mt-auto {
          padding-top: 10px;
        }
        .plants-product-grid article[data-reveal-card] .mt-auto .flex-col span:last-child {
          font-size: 17px;
          color: #143826;
        }

        /* Plants page Add button: brand green background, white text and icon, darker green hover */
        .plants-product-grid article[data-reveal-card] .plants-add-btn {
          background-color: #06452E;
          color: #ffffff !important;
          border: 1px solid #06452E;
          transition: transform 0.25s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.25s cubic-bezier(0.16, 1, 0.3, 1), background-color 0.2s ease;
        }
        .plants-product-grid article[data-reveal-card] .plants-add-btn span {
          color: #ffffff !important;
        }
        .plants-product-grid article[data-reveal-card] .plants-add-btn:hover {
          background-color: #043824;
          border-color: #043824;
          color: #ffffff !important;
          transform: translateY(-2px) scale(1.02);
          box-shadow: 0 6px 16px rgba(6, 69, 46, 0.25);
        }
        .plants-product-grid article[data-reveal-card] .plants-add-btn:active {
          transform: translateY(0) scale(0.97);
        }
        .plants-product-grid article[data-reveal-card] .plants-add-btn:hover span {
          color: #ffffff !important;
        }
        .plants-product-grid article[data-reveal-card] .plants-add-btn.is-added {
          background-color: #06452E;
          color: #ffffff !important;
        }
        .plants-product-grid article[data-reveal-card] .plants-add-btn.is-added span {
          color: #ffffff !important;
        }
      `}</style>

      {/* SECTION 1: PLANTS HERO BANNER */}
      <div
        onClickCapture={(event) => {
          const target = event.target;
          const exploreLink = target instanceof Element
            ? target.closest('a[href="#plants-collection"]')
            : null;
          if (!exploreLink) return;
          event.preventDefault();
          event.stopPropagation();
          collectionSectionRef.current?.scrollIntoView({
            behavior: "smooth",
            block: "start",
          });
        }}
      >
        <HeroBanner plantsHero />
      </div>

      {/* White section separator */}
      <div className="w-full bg-white" style={{ height: "10px" }} aria-hidden="true" />

      {/* SECTION 2: PRODUCT LISTING WITH 2-COLUMN FILTER SIDEBAR */}
      <section
        ref={collectionSectionRef}
        id="plants-collection"
        className="relative isolate w-full overflow-hidden bg-[#FCFAF4] py-10 sm:py-14 lg:py-16"
        style={{ scrollMarginTop: "80px" }}
        aria-label="Plant Collection"
      >
        <AboutEdgeLeaves />

        <div className="relative z-10 mx-auto w-[92%] max-w-[1280px]">
          {/* Centered Heading Section (Preserved) */}
          <div data-scroll-reveal="fade-up" className="mb-6 text-center sm:mb-8">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#3B6F45] sm:text-[12px]">
              NURTURED IN OUR GREENHOUSES
            </p>
            <h2 className="font-serif-heading mx-auto mt-2 text-[26px] font-bold tracking-tight text-[#18382B] sm:text-[34px] md:text-[38px]">
              Explore All Plants
            </h2>
            <p className="mx-auto mt-2 text-[13px] text-[#5E7163] sm:text-[14px]">
              {isLoading ? (
                "Fetching our fresh greenhouse selection..."
              ) : error ? (
                "Could not connect to our plant catalog right now."
              ) : (
                <>
                  Showing{" "}
                  <span className="font-semibold text-[#18382B]">
                    {filteredProducts.length}
                  </span>{" "}
                  botanical companion{filteredProducts.length === 1 ? "" : "s"}
                </>
              )}
            </p>
          </div>

          {/* Left-Aligned Filters Control Row (NO horizontal divider line) */}
          <div data-scroll-reveal="fade-up" data-stagger="1" className="mb-6 flex flex-wrap items-center gap-3 sm:mb-8 sm:gap-4">
            {/* Filters Button with Visually Obvious Active State */}
            <button
              type="button"
              onClick={() => setIsFilterOpen((prev) => !prev)}
              className={`btn-premium-outline inline-flex cursor-pointer items-center gap-2 rounded-full px-4 py-2 text-[13px] font-semibold shadow-sm ${
                isFilterOpen
                  ? "border border-[#06452E] bg-[#06452E] text-white"
                  : "border border-[#D0DEC4] bg-white text-[#1B3B2F] hover:bg-[#F2F7ED]"
              }`}
              aria-expanded={isFilterOpen}
              aria-label={isFilterOpen ? "Close filters" : "Open filters"}
            >
              {isFilterOpen ? (<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="h-4 w-4" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>) : (<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4" aria-hidden="true"><path d="M4 6h16M7 12h10M10 18h4" /></svg>)}
              <span>Filters</span>
              {activeFiltersCount > 0 && (
                <span
                  className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold ${
                    isFilterOpen
                      ? "bg-white text-[#06452E]"
                      : "bg-[#06452E] text-white"
                  }`}
                >
                  {activeFiltersCount}
                </span>
              )}
            </button>
          </div>

          {/* ── Main Two-Column Layout Container ── */}
          <div
            className={`plants-layout-container ${
              isFilterOpen ? "with-sidebar" : "without-sidebar"
            }`}
          >
            {/* Main Filter Sidebar */}
            {isFilterOpen && (
              <aside
                data-scroll-reveal="left"
                className="plants-sidebar-wrapper md:sticky md:top-24"
                aria-label="Filter Plants"
              >
                {renderSidebarContent()}
              </aside>
            )}

            {/* Right Column: Top Summary Bar (when sidebar open) + Product Grid */}
            <div className="plants-content-wrapper min-w-0">{/* Product Grid / States */}
              {isLoading ? (
                <div
                  role="status"
                  aria-label="Loading products"
                  className="plants-product-grid w-full"
                >
                  {[...Array(6)].map((_, idx) => (
                    <div
                      key={idx}
                      className="flex flex-col rounded-[18px] border border-[#E2E8D8] bg-white p-3 shadow-[0_4px_16px_rgba(20,56,38,0.05)] animate-pulse"
                    >
                      <div className="aspect-[4/3.3] w-full rounded-[12px] bg-[#E3E8DE]" />
                      <div className="mt-3 flex items-center justify-between">
                        <div className="h-3 w-16 rounded bg-[#E3E8DE]" />
                        <div className="h-3 w-12 rounded bg-[#E3E8DE]" />
                      </div>
                      <div className="mt-2.5 h-4 w-3/4 rounded bg-[#D6DED0]" />
                      <div className="mt-1.5 h-3 w-1/2 rounded bg-[#E3E8DE]" />
                      <div className="mt-4 flex items-center justify-between pt-2">
                        <div className="h-5 w-16 rounded bg-[#D6DED0]" />
                        <div className="h-8 w-16 rounded-lg bg-[#D6DED0]" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : error ? (
                <div
                  role="alert"
                  className="mx-auto flex min-h-[300px] max-w-lg flex-col items-center justify-center rounded-[20px] border border-[#F3C7C7] bg-[#FFF8F8] p-8 text-center shadow-sm"
                >
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#FDE8E8] text-[#C62828]">
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="h-6 w-6"
                    >
                      <circle cx="12" cy="12" r="10" />
                      <line x1="12" y1="8" x2="12" y2="12" />
                      <line x1="12" y1="16" x2="12.01" y2="16" />
                    </svg>
                  </div>
                  <h3 className="mt-3 font-serif-heading text-[20px] font-bold text-[#203D2E]">
                    Unable to Load Products
                  </h3>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-[#6B7280]">
                    {error}
                  </p>
                  <button
                    type="button"
                    onClick={loadProducts}
                    className="btn-premium mt-5 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#06452E] px-5 py-2.5 text-[13px] font-semibold text-white shadow-sm transition hover:bg-[#043322]"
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
                      <path d="M3 12a9 9 0 0 1 15-6.7L21 8" />
                      <path d="M21 3v5h-5" />
                      <path d="M21 12a9 9 0 0 1-15 6.7L3 16" />
                      <path d="M3 21v-5h5" />
                    </svg>
                    Try Again
                  </button>
                </div>
              ) : catalog.length === 0 ? (
                <div className="flex min-h-[300px] flex-col items-center justify-center rounded-[20px] border border-dashed border-[#CCD8C4] bg-white p-8 text-center">
                  <p className="font-serif-heading text-[18px] font-bold text-[#18382B]">
                    No products available
                  </p>
                  <p className="mt-1 text-[13px] text-[#637567]">
                    Check back soon for fresh additions to our nursery collection.
                  </p>
                </div>
              ) : filteredProducts.length === 0 ? (
                <div data-scroll-reveal="fade-up" className="flex min-h-[300px] flex-col items-center justify-center rounded-[20px] border border-dashed border-[#CCD8C4] bg-white p-8 text-center">
                  <p className="text-[16px] font-bold text-[#18382B]">
                    No plants found matching these filters
                  </p>
                  <p className="mt-1 text-[13px] text-[#637567]">
                    Try clearing one or more active filters to see all available plants.
                  </p>
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="btn-premium mt-4 cursor-pointer rounded-full bg-[#06452E] px-5 py-2 text-[13px] font-semibold text-white shadow-sm hover:bg-[#043322]"
                  >
                    Reset All Filters
                  </button>
                </div>
              ) : (
                <>
                <div ref={productGridRef} className="plants-product-grid w-full">
                  {paginatedProducts.map((product, idx) => (
                    <div
                      key={product.id}
                      data-scroll-reveal="fade-up"
                      data-stagger={(idx % 6) + 1}
                      className="h-full"
                    >
                      <ProductCard product={product} whiteAddButton />
                    </div>
                  ))}
                </div>
                {totalPages > 1 && (
                  <nav className="mt-7 flex items-center justify-center gap-2" aria-label="Plant catalog pagination">
                    <button type="button" onClick={() => handlePageChange(Math.max(1, effectivePage - 1))} disabled={effectivePage === 1} aria-label="Previous page" className="flex h-9 w-9 items-center justify-center rounded-full border border-[#D0DEC4] bg-white text-[#06452E] transition hover:bg-[#F0F5EB] disabled:cursor-not-allowed disabled:opacity-40">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>
                    </button>
                    {Array.from({ length: totalPages }, (_, index) => index + 1).map((page) => (
                      <button key={page} type="button" onClick={() => handlePageChange(page)} aria-current={effectivePage === page ? "page" : undefined} className={`flex h-9 min-w-9 items-center justify-center rounded-full px-2 text-[13px] font-semibold transition ${effectivePage === page ? "bg-[#06452E] text-white" : "border border-[#D0DEC4] bg-white text-[#06452E] hover:bg-[#F0F5EB]"}`}>
                        {page}
                      </button>
                    ))}
                    <button type="button" onClick={() => handlePageChange(Math.min(totalPages, effectivePage + 1))} disabled={effectivePage === totalPages} aria-label="Next page" className="flex h-9 w-9 items-center justify-center rounded-full border border-[#D0DEC4] bg-white text-[#06452E] transition hover:bg-[#F0F5EB] disabled:cursor-not-allowed disabled:opacity-40">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden="true"><path d="m9 18 6-6-6-6" /></svg>
                    </button>
                  </nav>
                )}
                </>
              )}
            </div>
          </div>
        </div>
      </section>



      {/* White section separator */}
      <div className="w-full bg-white" style={{ height: "10px" }} aria-hidden="true" />

      {/* SECTION 3: WHY CHOOSE KANCHAN */}
      <WhyChooseKanchan aboutEdgeLeaves />

      {/* White section separator */}
      <div className="w-full bg-white" style={{ height: "10px" }} aria-hidden="true" />

      {/* SECTION 4: EMAIL CTA BANNER (Using GreenCommunity as required) */}
      <GreenCommunity />

      {/* White section separator */}
      <div className="w-full bg-white" style={{ height: "10px" }} aria-hidden="true" />

      {/* SECTION 5: FREQUENTLY ASKED QUESTIONS */}
      <AboutFaq />

      {/* White section separator before global footer */}
      <div className="w-full bg-white" style={{ height: "10px" }} aria-hidden="true" />
    </div>
  );
}
