import { useState } from "react";
import { getProductImageSources } from "../../services/productApi";

type ProductImageProps = React.ImgHTMLAttributes<HTMLImageElement> & { src?: string };

function NeutralProductImagePlaceholder() {
  return (
    <div className="flex h-full w-full items-center justify-center bg-[#F7F7F2] text-[#7A8C80]" aria-hidden="true">
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="h-7 w-7">
        <path strokeLinecap="round" strokeLinejoin="round" d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 4.18 2 8 0 5.5-4.78 10-10 10Z" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M2 21c0-3 1.85-5.36 5.08-6" />
      </svg>
    </div>
  );
}

export default function ProductImage({ src, onError, ...props }: ProductImageProps) {
  const sources = getProductImageSources(src);
  const [sourceIndex, setSourceIndex] = useState(0);
  if (!sources[sourceIndex]) return <NeutralProductImagePlaceholder />;
  return (
    <img
      {...props}
      src={sources[sourceIndex]}
      onError={(event) => {
        if (sourceIndex < sources.length - 1) {
          setSourceIndex((current) => current + 1);
        } else {
          onError?.(event);
        }
      }}
    />
  );
}

export { NeutralProductImagePlaceholder };