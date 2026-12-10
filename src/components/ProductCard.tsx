import { memo, type SyntheticEvent } from "react";
import { Link } from "react-router-dom";
import type { Product } from "@/data/products";
import { formatMoney } from "@/lib/money";
import { isNewProduct } from "@/lib/productFreshness";
import { cardImages, printifyImage, productSrcSet } from "@/lib/images";
import { isSoldOut, priceRange, sizeSpan } from "@/lib/shop";
import JesterMark from "@/components/brand/JesterMark";
import { cn } from "@/lib/utils";

const FALLBACK_IMAGE = "/mockups/product-fallback.svg";

const onImageError = (event: SyntheticEvent<HTMLImageElement>) => {
  const image = event.currentTarget;
  if (image.dataset.failed) return;
  image.dataset.failed = "1";
  image.removeAttribute("srcset");
  image.src = FALLBACK_IMAGE;
};

interface ProductCardProps {
  product: Product;
  /** Playing-card index in the corner (A, K, Q...). Decorative. */
  rank?: string;
  /** First row above the fold: load eagerly. */
  priority?: boolean;
  className?: string;
}

/** A product as a playing card: front image, worn image on hover, honest badges only. */
const ProductCard = ({ product, rank, priority = false, className }: ProductCardProps) => {
  const { front, alt } = cardImages(product);
  const soldOut = isSoldOut(product);
  const isNew = isNewProduct(product.createdAt);
  const { min, max } = priceRange(product);
  const colourCount = product.colors?.length ?? 0;
  const facts = [
    colourCount > 1 ? `${colourCount} colours` : product.colors?.[0]?.name,
    sizeSpan(product.sizes),
  ].filter(Boolean);
  const sizes = "(min-width: 1024px) 23vw, (min-width: 640px) 31vw, 46vw";

  return (
    <article className={cn("group relative", className)}>
      <Link
        to={`/product/${product.id}`}
        className="block focus-visible:outline-offset-4"
      >
        <div className="relative aspect-[4/5] overflow-hidden border border-ej-line bg-[#111] transition-colors duration-200 group-hover:border-ej-bone/60">
          <img
            src={printifyImage(front, 400)}
            srcSet={productSrcSet(front)}
            sizes={sizes}
            alt=""
            loading={priority ? "eager" : "lazy"}
            decoding="async"
            onError={onImageError}
            className="absolute inset-0 h-full w-full scale-[1.02] object-cover transition-[opacity,transform] duration-500 ease-out group-hover:scale-[1.05]"
          />
          {alt ? (
            <img
              src={printifyImage(alt, 400)}
              srcSet={productSrcSet(alt)}
              sizes={sizes}
              alt=""
              loading="lazy"
              decoding="async"
              onError={onImageError}
              className="absolute inset-0 hidden h-full w-full object-cover opacity-0 transition-opacity duration-500 [@media(hover:hover)]:block group-hover:opacity-100"
            />
          ) : null}
          {rank ? (
            <span
              aria-hidden="true"
              className="absolute left-2.5 top-2 flex flex-col items-center font-display text-[26px] leading-[0.9] text-ej-bone drop-shadow-[0_1px_2px_rgba(0,0,0,.6)]"
            >
              {rank}
              <JesterMark className="mt-1 h-3.5 w-3.5" ink="#c8102e" bell="#efe9df" ground="#111" />
            </span>
          ) : null}
          {soldOut || isNew ? (
            <span className="label absolute right-2 top-2 bg-ej-bone px-2 py-1 text-[11px] text-ej-black">
              {soldOut ? "Sold out" : "New"}
            </span>
          ) : null}
        </div>
        <div className="mt-3 flex items-start justify-between gap-3">
          <h3 className="line-clamp-2 text-[14px] font-semibold normal-case leading-snug tracking-normal text-ej-bone sm:text-[15px]">
            {product.name}
          </h3>
        </div>
        <p className="mt-1 text-[14px] font-bold text-ej-bone sm:text-[15px]">
          {min !== max ? <span className="font-medium text-ej-mute">From </span> : null}
          {formatMoney(min)}
        </p>
        {facts.length ? <p className="mt-0.5 text-[13px] text-ej-mute">{facts.join(" · ")}</p> : null}
      </Link>
    </article>
  );
};

export default memo(ProductCard);
