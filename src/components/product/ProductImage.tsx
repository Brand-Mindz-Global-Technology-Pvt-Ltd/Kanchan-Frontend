import ImageWithFallback from "../shared/ImageWithFallback";
export default function ProductImage(props: React.ImgHTMLAttributes<HTMLImageElement> & { src?: string }) { return <ImageWithFallback {...props} placeholderLabel="Product image unavailable" />; }
export { default as NeutralProductImagePlaceholder } from "../shared/ImageWithFallback";