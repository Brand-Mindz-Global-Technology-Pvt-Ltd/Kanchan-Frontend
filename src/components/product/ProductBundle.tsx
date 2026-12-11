import { navigateTo } from "../../context/ShopContext";

export interface ProductBundleProps {
  onAddBundleToBag?: (
    items: {
      id: string;
      name: string;
      potSize: string;
      price: number;
      quantity: number;
      image: string;
    }[]
  ) => void;
}

export default function ProductBundle(_props: ProductBundleProps = {}) {
  return (
    <section
      aria-label="Curated Garden Sets"
      className="flex flex-col items-start justify-between gap-4 rounded-[24px] border border-[#E6EADF] bg-white p-5 shadow-[0_4px_20px_rgba(20,56,38,0.06)] sm:flex-row sm:items-center sm:p-7"
    >
      <div>
        <span className="text-[11px] font-bold uppercase tracking-wider text-[#3B6F45]">
          NURSERY COLLECTION
        </span>
        <h2 className="font-serif-heading mt-1 text-[22px] font-bold text-[#18382B] sm:text-[26px]">
          Complete Your Green Corner
        </h2>
        <p className="mt-1 text-[13px] text-[#5E7163]">
          Pair live plants with pots, soil mixes, and organic care essentials directly from our live catalog.
        </p>
      </div>

      <a
        href="/plants"
        onClick={(e) => {
          e.preventDefault();
          navigateTo("/plants");
        }}
        className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full bg-[#06452E] px-6 py-2.5 text-[13px] font-semibold text-white shadow-sm transition hover:bg-[#043322]"
      >
        <span>Browse All Plants</span>
        <span aria-hidden="true">&rsaquo;</span>
      </a>
    </section>
  );
}

