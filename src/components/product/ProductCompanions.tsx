import { useState, useEffect } from "react";
import ProductCard, { type Product } from "../home/ProductCard";
import { useShop } from "../../context/ShopContext";
import { getProductsApi, resolveProductImage } from "../../services/productApi";

export default function ProductCompanions() {
  const { selectedProductId, navigateTo } = useShop();
  const [companions, setCompanions] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [hasError, setHasError] = useState<boolean>(false);

  useEffect(() => {
    let isMounted = true;
    setIsLoading(true);
    setHasError(false);

    getProductsApi()
      .then((data) => {
        if (!isMounted) return;
        const mapped: Product[] = data
          .filter((p) => p.id !== selectedProductId)
          .slice(0, 4)
          .map((p) => ({
            id: p.id,
            name: p.name,
            subtitle: p.subtitle || "",
            ...(p.originalPrice ? { originalPrice: p.originalPrice } : {}),
            price: p.price,
            rating:
              typeof p.rating === "number" && Number.isFinite(p.rating)
                ? p.rating
                : 0,
            badge: p.badge || "",
            badgeBg: p.badgeBg,
            image: resolveProductImage(p.image),
            category: p.category,
            stock: p.stock,
            light: p.light,
            description: p.description,
          }));
        setCompanions(mapped);
      })
      .catch(() => {
        if (!isMounted) return;
        setCompanions([]);
        setHasError(true);
      })
      .finally(() => {
        if (isMounted) {
          setIsLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [selectedProductId]);

  return (
    <section aria-label="Complementary Green Companions" className="w-full">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#3B6F45]">
            YOU MIGHT ALSO LOVE
          </span>
          <h2 className="font-serif-heading mt-1 text-[24px] font-bold text-[#18382B] sm:text-[28px]">
            Complementary Green Companions
          </h2>
        </div>

        <a
          href="/plants"
          onClick={(e) => {
            e.preventDefault();
            navigateTo("/plants");
          }}
          className="text-[13px] font-semibold text-[#06452E] hover:underline"
        >
          View All Plants &rsaquo;
        </a>
      </div>

      {isLoading ? (
        <div
          role="status"
          aria-label="Loading companion plants"
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 sm:gap-5"
        >
          {[...Array(4)].map((_, idx) => (
            <div
              key={idx}
              className="flex flex-col rounded-[20px] border border-[#E6E9DF] bg-white p-4 shadow-[0px_8px_24px_0px_#1A43240A] animate-pulse"
            >
              <div className="aspect-square w-full rounded-[14px] bg-[#E3E8DE]" />
              <div className="mt-3 h-4 w-3/4 rounded bg-[#D6DED0]" />
              <div className="mt-1.5 h-3 w-1/2 rounded bg-[#E3E8DE]" />
              <div className="mt-4 flex items-center justify-between pt-2">
                <div className="h-5 w-16 rounded bg-[#D6DED0]" />
                <div className="h-8 w-16 rounded-lg bg-[#D6DED0]" />
              </div>
            </div>
          ))}
        </div>
      ) : companions.length > 0 ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 sm:gap-5">
          {companions.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      ) : (
        <div className="rounded-[20px] border border-dashed border-[#CCD8C4] bg-white p-6 text-center">
          <p className="text-[14px] font-semibold text-[#18382B]">
            {hasError
              ? "Unable to load additional plants right now."
              : "Explore our full nursery collection for more plants."}
          </p>
          <a
            href="/plants"
            onClick={(e) => {
              e.preventDefault();
              navigateTo("/plants");
            }}
            className="mt-3 inline-flex cursor-pointer items-center justify-center rounded-full bg-[#06452E] px-5 py-2 text-[12.5px] font-semibold text-white shadow-xs transition hover:bg-[#043322]"
          >
            View All Plants
          </a>
        </div>
      )}
    </section>
  );
}

