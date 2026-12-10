import { memo, useEffect, useMemo, useRef, useState, type CSSProperties, type SyntheticEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { X } from "lucide-react";
import type { Product } from "@/data/products";
import { useCartActions } from "@/components/cart/cart";
import { formatMoney } from "@/lib/money";
import { isNewProduct } from "@/lib/productFreshness";
import { cardImages, printifyImage, productSrcSet } from "@/lib/images";
import { isSoldOut, priceRange, sizeSpan } from "@/lib/shop";
import { buildLine, defaultColour, emitDealt, sizesFor } from "@/lib/hand";
import { trackConversionEvent } from "@/lib/conversion";
import { cn } from "@/lib/utils";

const FALLBACK_IMAGE = "/mockups/product-fallback.svg";

const onImageError = (event: SyntheticEvent<HTMLImageElement>) => {
  const image = event.currentTarget;
  if (image.dataset.failed) return;
  image.dataset.failed = "1";
  image.removeAttribute("srcset");
  image.src = FALLBACK_IMAGE;
};

type PlayingCardProps = {
  product: Product;
  /** Corner index (A, K, Q...). Decorative. */
  rank: string;
  priority?: boolean;
  className?: string;
  style?: CSSProperties;
  sizes?: string;
  /** Small cards (two-up on phones): tighter back face. */
  compact?: boolean;
};

/** Corner index: rank over a small red diamond. */
export const CardIndex = ({ rank, className, tone = "bone" }: { rank: string; className?: string; tone?: "bone" | "ink" }) => (
  <span
    aria-hidden="true"
    className={cn(
      "ej-index pointer-events-none absolute flex flex-col items-center font-display text-[26px] leading-[0.85]",
      tone === "bone" ? "text-ej-bone" : "text-ej-black",
      className
    )}
  >
    {rank}
    <span className="ej-suit mt-1 !h-2.5 !w-2.5" />
  </span>
);

/**
 * A product as a playing card. The face links to the product. "Turn over" flips it to the back,
 * where sizes and add-to-hand sit, so a buyer can add without leaving the deck.
 */
const PlayingCard = ({ product, rank, priority = false, className, style, sizes, compact = false }: PlayingCardProps) => {
  const navigate = useNavigate();
  const { add } = useCartActions();
  const [flipped, setFlipped] = useState(false);
  const [size, setSize] = useState("");
  const [error, setError] = useState("");
  const [tilt, setTilt] = useState<{ rx: number; ry: number; mx: number } | null>(null);
  const backRef = useRef<HTMLDivElement>(null);
  const frontRef = useRef<HTMLDivElement>(null);
  const flipButtonRef = useRef<HTMLButtonElement>(null);
  const cardRef = useRef<HTMLElement>(null);

  const { front, alt } = cardImages(product);
  const soldOut = isSoldOut(product);
  const isNew = isNewProduct(product.createdAt);
  const { min, max } = priceRange(product);
  const colour = useMemo(() => defaultColour(product), [product]);
  const sizeOptions = useMemo(() => sizesFor(product, colour), [product, colour]);
  const colourCount = product.colors?.length ?? 0;
  // Sizes first: on a narrow card the truncation eats the colour count, never the size range.
  const facts = [sizeSpan(product.sizes), colourCount > 1 ? `${colourCount} colours` : product.colors?.[0]?.name].filter(Boolean);
  const imgSizes = sizes ?? "(min-width: 1024px) 22vw, (min-width: 640px) 30vw, 70vw";

  // The hidden face must not take focus or be read out.
  useEffect(() => {
    if (backRef.current) backRef.current.inert = !flipped;
    if (frontRef.current) frontRef.current.inert = flipped;
  }, [flipped]);

  const turn = (next: boolean) => {
    setFlipped(next);
    setError("");
    requestAnimationFrame(() => {
      if (next) backRef.current?.querySelector<HTMLElement>("input:not(:disabled), button")?.focus({ preventScroll: true });
      else flipButtonRef.current?.focus({ preventScroll: true });
    });
  };

  const addToHand = () => {
    const result = buildLine(product, colour, size);
    if (!result.ok || !result.item) {
      setError(result.reason === "size" ? "Pick a size first." : "That size isn't available right now.");
      return;
    }
    add(result.item);
    trackConversionEvent("pdp_add_to_cart", { productId: product.id });
    emitDealt({
      name: product.name,
      detail: [colour, size].filter(Boolean).join(" · "),
      image: result.item.image,
      from: cardRef.current?.getBoundingClientRect(),
    });
    setFlipped(false);
    setSize("");
  };

  const onPointerMove = (event: React.PointerEvent<HTMLElement>) => {
    if (event.pointerType !== "mouse" || flipped) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width;
    const y = (event.clientY - rect.top) / rect.height;
    setTilt({ rx: (0.5 - y) * 10, ry: (x - 0.5) * 12, mx: x });
  };

  return (
    <article
      ref={cardRef}
      className={cn("ej-flip group relative", className)}
      style={style}
      onPointerMove={onPointerMove}
      onPointerLeave={() => setTilt(null)}
    >
      <div
        className={cn("ej-flip-inner aspect-[5/7]", flipped && "is-flipped")}
        style={
          tilt && !flipped
            ? { transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`, transition: "transform .15s ease-out" }
            : undefined
        }
      >
        {/* Face */}
        <div
          ref={frontRef}
          className="ej-face ej-stock-ink absolute inset-0 flex flex-col overflow-hidden rounded-card border border-white/10 shadow-card"
        >
          <div className="relative m-2 mb-0 aspect-square overflow-hidden rounded-[10px] bg-[#0a0909]">
            <img
              src={printifyImage(front, 400)}
              srcSet={productSrcSet(front)}
              sizes={imgSizes}
              alt=""
              loading={priority ? "eager" : "lazy"}
              decoding="async"
              onError={onImageError}
              className="absolute inset-0 h-full w-full scale-[1.04] object-cover object-[50%_30%] transition-transform duration-700 ease-out group-hover:scale-[1.08]"
            />
            {alt ? (
              <img
                src={printifyImage(alt, 400)}
                srcSet={productSrcSet(alt)}
                sizes={imgSizes}
                alt=""
                loading="lazy"
                decoding="async"
                onError={onImageError}
                className="absolute inset-0 hidden h-full w-full object-cover object-[50%_30%] opacity-0 transition-opacity duration-500 [@media(hover:hover)]:block group-hover:opacity-100"
              />
            ) : null}
            <CardIndex rank={rank} className="left-1.5 top-1.5 rounded-lg bg-ej-black/75 px-1.5 pb-1.5 pt-1 backdrop-blur-sm" />
            {soldOut || isNew ? (
              <span className="absolute right-2 top-2 rounded-full bg-ej-bone px-2.5 py-1 text-[12px] font-bold text-ej-black">
                {soldOut ? "Sold out" : "New"}
              </span>
            ) : null}
          </div>
          <div className={cn("flex flex-1 flex-col", compact ? "px-3 pb-2.5 pt-2.5" : "px-3.5 pb-3 pt-3")}>
            <h3 className={cn("font-bold leading-snug text-ej-bone", compact ? "line-clamp-1 text-[14px]" : "line-clamp-2 text-[15px]")}>
              <Link
                to={`/product/${product.id}`}
                className="after:absolute after:inset-0 after:rounded-card after:content-[''] focus-visible:outline-none focus-visible:after:outline focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-ej-bone"
              >
                {product.name}
              </Link>
            </h3>
            <p className="num mt-1 text-[15px] font-bold text-ej-bone">
              {min !== max ? <span className="font-medium text-ej-mute">From </span> : null}
              {formatMoney(min)}
            </p>
            {facts.length ? <p className={cn("mt-0.5 truncate text-[13px] text-ej-mute", !soldOut && "pr-10")}>{facts.join(" · ")}</p> : null}
          </div>
          {!soldOut ? (
            <button
              ref={flipButtonRef}
              type="button"
              onClick={() => turn(true)}
              aria-expanded={flipped}
              aria-label={`Quick add ${product.name}`}
              className="absolute bottom-2 right-2 z-10 inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-ej-black/70 text-ej-bone backdrop-blur transition-colors hover:bg-ej-bone hover:text-ej-black"
            >
              <span aria-hidden="true" className="text-[22px] font-light leading-none">+</span>
            </button>
          ) : null}
          <span className="ej-foil" style={{ ["--mx" as string]: tilt?.mx ?? 0.5, ["--foil" as string]: tilt ? 0.28 : 0 }} />
        </div>

        {/* Back */}
        <div
          ref={backRef}
          aria-hidden={!flipped}
          className="ej-face ej-face-back ej-back overflow-hidden rounded-card shadow-card"
        >
          <div className={cn("absolute inset-[11px] flex flex-col rounded-[9px] bg-ej-black/95", compact ? "p-2.5" : "p-3.5")}>
            <div className="flex items-start justify-between gap-1">
              <p className={cn("font-bold leading-snug text-ej-bone", compact ? "line-clamp-1 text-[13px]" : "line-clamp-2 text-[14px]")}>
                {product.name}
              </p>
              <button
                type="button"
                onClick={() => turn(false)}
                aria-label="Turn the card back"
                className="-mr-2 -mt-2 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ej-mute hover:text-ej-bone"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <fieldset className="mt-1">
              <legend className="text-[13px] text-ej-mute">{compact ? "Size" : `${colour ? `${colour} · ` : ""}pick a size`}</legend>
              <div className={cn("mt-1.5 grid gap-1.5", compact ? "grid-cols-4" : "grid-cols-3")}>
                {sizeOptions.map(({ size: value, enabled }) => (
                  <label key={value} className={cn("relative", enabled ? "cursor-pointer" : "cursor-not-allowed")}>
                    <input
                      type="radio"
                      name={`card-size-${product.id}`}
                      value={value}
                      checked={size === value}
                      disabled={!enabled}
                      onChange={() => {
                        setSize(value);
                        setError("");
                      }}
                      className="peer sr-only"
                    />
                    <span className={cn("num flex items-center justify-center rounded-md border", compact ? "h-9 text-[12px]" : "h-10 text-[14px]", " border-ej-field font-semibold text-ej-bone transition-colors peer-checked:border-ej-bone peer-checked:bg-ej-bone peer-checked:text-ej-black peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ej-bone peer-disabled:border-ej-line peer-disabled:text-ej-mute peer-disabled:line-through")}>
                      {value}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
            <p role="alert" className="mt-1 min-h-[18px] text-[12px] font-semibold leading-tight text-ej-red-text">
              {error}
            </p>
            <div className="mt-auto grid gap-1.5">
              <button type="button" onClick={addToHand} className="ej-btn ej-btn-red !min-h-11 w-full !px-3 text-[14px]">
                Add to hand
              </button>
              <button
                type="button"
                onClick={() => navigate(`/product/${product.id}`)}
                className={cn(compact && "hidden", "inline-flex min-h-11 items-center justify-center text-[13px] font-semibold text-ej-bone underline decoration-ej-bone/40 underline-offset-4")}
              >
                Photos, fit and details
              </button>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
};

export default memo(PlayingCard);
