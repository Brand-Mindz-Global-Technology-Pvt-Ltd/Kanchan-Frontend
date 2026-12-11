import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import CategoryCard from "./CategoryCard";
import HomeEdgeLeaves from "./HomeEdgeLeaves";
import {
  AnimatedHeadingText,
  useDecorativeLeafReveal,
} from "../../hooks/useDecorativeLeafReveal";
import {
  getCategoriesApi,
  API_BASE_URL,
  type Category,
} from "../../services/categoryApi";

// Category images
import img1 from "../../assets/categories/img-1.png"; // Potted succulent
import img2 from "../../assets/categories/img-2.png"; // Greenhouse interior
import img3 from "../../assets/categories/img-3.png"; // Potting soil & scoop
import img4 from "../../assets/categories/img-4.png"; // Raised vegetable bed
import img5 from "../../assets/categories/img-5.png"; // Garden path with pink flowers
import img6 from "../../assets/categories/img-6.png"; // Gloved hands planting

export const HOME_CATEGORIES = [
  {
    id: "indoor-outdoor-plants",
    image: img2,
    title: "Indoor & Outdoor Plants",
    description:
      "Lush foliage for cozy interiors and vibrant exteriors. Perfect for every space.",
    iconBg: "#EBF5EC",
    iconColor: "#2D613D",
    icon: (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-5 w-5"
        aria-hidden="true"
      >
        <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z" />
        <path d="M2 21c0-3 1.85-5.36 5.08-6" />
      </svg>
    ),
  },
  {
    id: "pots-planters",
    image: img1,
    title: "Pots & Planters",
    description:
      "Stylish and durable pots for beautiful green spaces.",
    iconBg: "#FFF4E5",
    iconColor: "#D47E20",
    icon: (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-5 w-5"
        aria-hidden="true"
      >
        <path d="M6 10h12l-1.5 9h-9L6 10Z" />
        <path d="M5 6h14a1 1 0 0 1 1 1v2a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1Z" />
      </svg>
    ),
  },
  {
    id: "seeds-seedlings",
    image: img3,
    title: "Seeds & Seedlings",
    description:
      "The best quality seeds to make your garden flourish.",
    iconBg: "#EBF5EC",
    iconColor: "#2D613D",
    icon: (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-5 w-5"
        aria-hidden="true"
      >
        <path d="M7 20h10" />
        <path d="M10 20c5.5-2.5.8-6.4 3-10" />
        <path d="M9.5 9.4c1.1.8 1.8 2.2 2.3 3.7-2 .4-3.5.4-4.8-.3-1.2-.6-2.3-1.9-3-4.2 2.8-.5 4.4.1 5.5.8Z" />
        <path d="M14.1 6a7 7 0 0 0-1.1 4c1.9-.1 3.3-.6 4.3-1.4 1-1 1.6-2.3 1.7-4.6-2.7.1-4 1-4.9 2Z" />
      </svg>
    ),
  },
  {
    id: "soil-growing-medium",
    image: img4,
    title: "Soil & Growing Medium",
    description:
      "Nutrient-rich growing media for healthy, thriving plants.",
    iconBg: "#F6ECE0",
    iconColor: "#99683B",
    icon: (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-5 w-5"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="3.5" />
        <path d="M12 3v2.5" />
        <path d="M12 18.5V21" />
        <path d="M3 12h2.5" />
        <path d="M18.5 12H21" />
        <path d="m5.64 5.64 1.76 1.76" />
        <path d="m16.6 16.6 1.76 1.76" />
        <path d="m5.64 18.36 1.76-1.76" />
        <path d="m16.6 7.4 1.76-1.76" />
      </svg>
    ),
  },
  {
    id: "organic-manure-fertilizers",
    image: img6,
    title: "Organic Manure & Fertilizers",
    description:
      "Natural nutrients for stronger, healthier plants and richer soil.",
    iconBg: "#EBF5EC",
    iconColor: "#2D613D",
    icon: (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-5 w-5"
        aria-hidden="true"
      >
        <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
        <path d="M3 6h18" />
        <path d="M16 10a4 4 0 0 1-8 0" />
      </svg>
    ),
  },
  {
    id: "gardening-tools",
    image: img5,
    title: "Gardening Tools",
    description:
      "Essential tools to make gardening easier and more enjoyable.",
    iconBg: "#FEEFE7",
    iconColor: "#CC5634",
    icon: (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-5 w-5"
        aria-hidden="true"
      >
        <path d="m14 7 3-3a2.12 2.12 0 0 1 3 3l-3 3" />
        <path d="m15 6-8.5 8.5a2.12 2.12 0 1 0 3 3L18 9" />
        <path d="m3 21 3.5-3.5" />
      </svg>
    ),
  },
];

type CategoryIconPreset = {
  iconBg: string;
  iconColor: string;
  icon: ReactNode;
};

const LEGACY_CATEGORY_IMAGE_MAP: Record<string, string> = {
  "img-1.png": img1,
  "img-2.png": img2,
  "img-3.png": img3,
  "img-4.png": img4,
  "img-5.png": img5,
  "img-6.png": img6,
};

const DEFAULT_CATEGORY_ICON_PRESET: CategoryIconPreset = {
  iconBg: "#EBF5EC",
  iconColor: "#2D613D",
  icon: (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
      aria-hidden="true"
    >
      <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z" />
      <path d="M2 21c0-3 1.85-5.36 5.08-6" />
    </svg>
  ),
};

const CATEGORY_ICON_PRESETS: Record<string, CategoryIconPreset> = {
  "indoor-outdoor-plants": DEFAULT_CATEGORY_ICON_PRESET,
  "pots-planters": {
    iconBg: "#FFF4E5",
    iconColor: "#D47E20",
    icon: (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-5 w-5"
        aria-hidden="true"
      >
        <path d="M6 10h12l-1.5 9h-9L6 10Z" />
        <path d="M5 6h14a1 1 0 0 1 1 1v2a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1Z" />
      </svg>
    ),
  },
  "seeds-seedlings": {
    iconBg: "#EBF5EC",
    iconColor: "#2D613D",
    icon: (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-5 w-5"
        aria-hidden="true"
      >
        <path d="M7 20h10" />
        <path d="M10 20c5.5-2.5.8-6.4 3-10" />
        <path d="M9.5 9.4c1.1.8 1.8 2.2 2.3 3.7-2 .4-3.5.4-4.8-.3-1.2-.6-2.3-1.9-3-4.2 2.8-.5 4.4.1 5.5.8Z" />
        <path d="M14.1 6a7 7 0 0 0-1.1 4c1.9-.1 3.3-.6 4.3-1.4 1-1 1.6-2.3 1.7-4.6-2.7.1-4 1-4.9 2Z" />
      </svg>
    ),
  },
  "soil-growing-medium": {
    iconBg: "#F6ECE0",
    iconColor: "#99683B",
    icon: (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-5 w-5"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="3.5" />
        <path d="M12 3v2.5" />
        <path d="M12 18.5V21" />
        <path d="M3 12h2.5" />
        <path d="M18.5 12H21" />
        <path d="m5.64 5.64 1.76 1.76" />
        <path d="m16.6 16.6 1.76 1.76" />
        <path d="m5.64 18.36 1.76-1.76" />
        <path d="m16.6 7.4 1.76-1.76" />
      </svg>
    ),
  },
  "organic-manure-fertilizers": {
    iconBg: "#EBF5EC",
    iconColor: "#2D613D",
    icon: (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-5 w-5"
        aria-hidden="true"
      >
        <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
        <path d="M3 6h18" />
        <path d="M16 10a4 4 0 0 1-8 0" />
      </svg>
    ),
  },
  "gardening-tools": {
    iconBg: "#FEEFE7",
    iconColor: "#CC5634",
    icon: (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-5 w-5"
        aria-hidden="true"
      >
        <path d="m14 7 3-3a2.12 2.12 0 0 1 3 3l-3 3" />
        <path d="m15 6-8.5 8.5a2.12 2.12 0 1 0 3 3L18 9" />
        <path d="m3 21 3.5-3.5" />
      </svg>
    ),
  },
};

function toCategorySlug(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

function resolveHomeCategoryImage(imagePath?: string): string {
  const trimmed = imagePath?.trim();
  if (!trimmed) return "";

  if (
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("data:") ||
    trimmed.startsWith("blob:") ||
    trimmed.startsWith("/assets/")
  ) {
    return trimmed;
  }

  if (trimmed.startsWith("/uploads/") || trimmed.startsWith("uploads/")) {
    const cleanPath = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
    return `${API_BASE_URL}${cleanPath}`;
  }

  const filename = trimmed.split("?")[0].split("/").pop()?.toLowerCase();
  if (filename && LEGACY_CATEGORY_IMAGE_MAP[filename]) {
    return LEGACY_CATEGORY_IMAGE_MAP[filename];
  }

  return "";
}

function OurCategories() {
  const sectionRef = useDecorativeLeafReveal<HTMLElement>();
  const [categories, setCategories] = useState<Category[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const isMountedRef = useRef<boolean>(true);

  const loadCategories = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await getCategoriesApi({ status: "Active" });
      if (!isMountedRef.current) return;
      const activeOnly = data.filter(
        (cat) => !cat.status || cat.status.toLowerCase() === "active"
      );
      setCategories(activeOnly);
    } catch (err: unknown) {
      if (!isMountedRef.current) return;
      const message =
        err instanceof Error
          ? err.message
          : "Unable to load categories right now.";
      setCategories([]);
      setError(message);
    } finally {
      if (isMountedRef.current) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    loadCategories();
    return () => {
      isMountedRef.current = false;
    };
  }, [loadCategories]);

  return (
    <section
      ref={sectionRef}
      className="relative isolate w-full overflow-hidden bg-[#FCFAF4] py-14 sm:py-16 lg:py-20 after:content-[''] after:absolute after:bottom-0 after:left-0 after:h-[4px] after:w-full after:bg-[#FCFAF4]"
      aria-labelledby="categories-heading"
    >
    <HomeEdgeLeaves
  placements={[
    {
      left: { top: "4%", width: "clamp(90px, 14vw, 190px)", opacity: 0.72 },
      right: { top: "4%", width: "clamp(90px, 14vw, 190px)", opacity: 0.72 },
    },
    {
      left: { bottom: "0%", width: "clamp(105px, 16vw, 220px)", opacity: 0.9 },
      right: { bottom: "0%", width: "clamp(105px, 16vw, 220px)", opacity: 0.9 },
    }
  ]}
/>
      <div className="relative z-10 mx-auto w-[92%] max-w-[1240px]">
        {/* Section Heading */}
        <div className="mb-10 text-center sm:mb-12">
          <p className="text-[12px] font-bold uppercase tracking-[0.16em] text-[#4A7C59]">
            Our Categories
          </p>

          <h2
            id="categories-heading"
            aria-label="Find Everything Your Garden Needs"
            className="mx-auto mt-2.5 max-w-[270px] font-serif text-[23px] font-bold leading-tight text-[#183B2B] sm:max-w-none sm:text-[36px] lg:text-[40px]"
          >
            <AnimatedHeadingText text="Find Everything Your Garden Needs" />
          </h2>

          <p
            data-reveal-paragraph
            className="mx-auto mt-2.5 max-w-[270px] text-[12px] leading-relaxed text-[#5A6E5F] sm:max-w-[620px] sm:text-[14px]"
          >
            Thoughtfully selected essentials for every kind of garden space.
            Balcony, and to terrace welcome.
          </p>
        </div>

        {/* Categories Grid */}
        {isLoading ? (
          <div
            className="mx-auto grid w-full max-w-[1200px] grid-cols-2 gap-4 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3"
            aria-busy="true"
            aria-label="Loading categories"
          >
            {Array.from({ length: 6 }).map((_, index) => (
              <div
                key={index}
                className="flex h-full min-w-0 flex-col overflow-hidden rounded-[20px] border border-[#19492A1A] bg-white shadow-[0px_10px_30px_0px_#1A432412] animate-pulse"
              >
                <div className="aspect-[4/3] sm:aspect-[16/10] w-full shrink-0 bg-[#ECE9E0]" />
                <div className="grid flex-1 grid-cols-[auto_minmax(0,1fr)] grid-rows-[auto_auto] items-center gap-x-2 gap-y-2 bg-white px-3 py-3 sm:flex sm:items-center sm:justify-between sm:gap-3 sm:px-5 sm:py-4">
                  <div className="row-start-1 h-8 w-8 shrink-0 rounded-full bg-[#E5EFE7] sm:h-11 sm:w-11" />
                  <div className="col-span-2 row-start-2 min-w-0 flex-1 space-y-2 sm:col-auto sm:row-auto">
                    <div className="h-4 w-3/4 rounded bg-[#E7ECE8]" />
                    <div className="h-3 w-full rounded bg-[#EFF3F0]" />
                  </div>
                  <div className="col-start-2 row-start-1 h-7 w-7 shrink-0 justify-self-end rounded-full bg-[#E5EFE7] sm:col-auto sm:row-auto sm:h-9 sm:w-9 sm:justify-self-auto" />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="mx-auto max-w-[540px] rounded-[20px] border border-[#19492A1A] bg-white px-6 py-8 text-center shadow-[0px_10px_30px_0px_#1A432412]">
            <p className="text-[14px] font-semibold text-[#183B2B]">
              Unable to load categories
            </p>
            <p className="mt-1.5 text-[12px] text-[#637567] sm:text-[13px]">
              {error}
            </p>
            <button
              type="button"
              onClick={loadCategories}
              className="mt-4 inline-flex cursor-pointer items-center justify-center rounded-full bg-[#184328] px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#12341F] sm:text-sm"
            >
              Retry
            </button>
          </div>
        ) : categories.length === 0 ? (
          <div className="mx-auto max-w-[540px] rounded-[20px] border border-[#19492A1A] bg-white px-6 py-8 text-center shadow-[0px_10px_30px_0px_#1A432412]">
            <p className="text-[14px] font-medium text-[#5A6E5F]">
              No categories available right now.
            </p>
          </div>
        ) : (
          <div className="mx-auto grid w-full max-w-[1200px] grid-cols-2 gap-4 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3">
            {categories.map((category) => {
              const slug = toCategorySlug(category.name);
              const iconStyle =
                CATEGORY_ICON_PRESETS[slug] ?? DEFAULT_CATEGORY_ICON_PRESET;
              const categoryParam = slug || category.name.trim();

              return (
                <CategoryCard
                  key={category.id}
                  image={resolveHomeCategoryImage(category.image)}
                  title={category.name}
                  description={category.description || ""}
                  iconBg={iconStyle.iconBg}
                  iconColor={iconStyle.iconColor}
                  icon={iconStyle.icon}
                  href={`/plants?category=${encodeURIComponent(categoryParam)}`}
                />
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

export default OurCategories;
