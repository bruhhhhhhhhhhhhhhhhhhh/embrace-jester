import { type SyntheticEvent, useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { printifyImage, productSrcSet } from "@/lib/images";
import { cn } from "@/lib/utils";

const FALLBACK_IMAGE = "/mockups/product-fallback.svg";

const onImageError = (event: SyntheticEvent<HTMLImageElement>) => {
  const image = event.currentTarget;
  if (image.dataset.failed) return;
  image.dataset.failed = "1";
  image.removeAttribute("srcset");
  image.src = FALLBACK_IMAGE;
};

type ProductGalleryProps = {
  images: string[];
  name: string;
  colour?: string;
};

/** Swipeable on phones, buttons and thumbnails everywhere. Never auto-advances. */
const ProductGallery = ({ images, name, colour }: ProductGalleryProps) => {
  const trackRef = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const total = images.length;

  useEffect(() => {
    setIndex(0);
    trackRef.current?.scrollTo({ left: 0 });
  }, [images]);

  const onScroll = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    setIndex(Math.round(el.scrollLeft / el.clientWidth));
  }, []);

  const go = (next: number) => {
    const el = trackRef.current;
    if (!el) return;
    const clamped = Math.max(0, Math.min(total - 1, next));
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({ left: clamped * el.clientWidth, behavior: reduce ? "auto" : "smooth" });
    setIndex(clamped);
  };

  const label = (i: number) => `${name}${colour ? ` in ${colour}` : ""}, image ${i + 1} of ${total}`;
  const navButton =
    "absolute top-1/2 z-10 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-ej-black/70 text-ej-bone backdrop-blur transition-colors hover:bg-ej-bone hover:text-ej-black disabled:opacity-0";

  return (
    <section aria-roledescription="carousel" aria-label={`${name} images`}>
      <div className="relative">
        <div
          ref={trackRef}
          onScroll={onScroll}
          tabIndex={0}
          role="group"
          aria-label="Product images: use arrow keys to browse"
          onKeyDown={(event) => {
            if (event.key === "ArrowRight") {
              event.preventDefault();
              go(index + 1);
            }
            if (event.key === "ArrowLeft") {
              event.preventDefault();
              go(index - 1);
            }
          }}
          className="flex snap-x snap-mandatory overflow-x-auto bg-[#111] [scrollbar-width:none] focus-visible:outline-offset-[-3px] [&::-webkit-scrollbar]:hidden"
        >
          {images.map((src, i) => (
            <div
              key={`${src}-${i}`}
              role="group"
              aria-roledescription="slide"
              aria-label={`${i + 1} of ${total}`}
              className="aspect-square w-full shrink-0 snap-center"
            >
              <img
                src={printifyImage(src, i === 0 ? 1200 : 400)}
                srcSet={productSrcSet(src)}
                sizes="(min-width: 1024px) 55vw, 100vw"
                alt={label(i)}
                loading={i === 0 ? "eager" : "lazy"}
                decoding="async"
                draggable={false}
                onError={onImageError}
                className="h-full w-full object-cover"
              />
            </div>
          ))}
        </div>
        {total > 1 ? (
          <>
            <button type="button" className={cn(navButton, "left-3")} onClick={() => go(index - 1)} disabled={index === 0} aria-label="Previous image">
              <ArrowLeft className="h-5 w-5" aria-hidden="true" />
            </button>
            <button type="button" className={cn(navButton, "right-3")} onClick={() => go(index + 1)} disabled={index >= total - 1} aria-label="Next image">
              <ArrowRight className="h-5 w-5" aria-hidden="true" />
            </button>
            <p className="num absolute bottom-3 left-3 rounded-full bg-ej-black/75 px-2.5 py-1 text-[12px] font-semibold text-ej-bone backdrop-blur" aria-hidden="true">
              {index + 1} / {total}
            </p>
          </>
        ) : null}
      </div>

      {total > 1 ? (
        <ul className="mt-3 hidden grid-cols-6 gap-2 md:grid" aria-label="Choose image">
          {images.slice(0, 12).map((src, i) => (
            <li key={`thumb-${src}-${i}`}>
              <button
                type="button"
                onClick={() => go(i)}
                aria-label={`Show image ${i + 1}`}
                aria-current={i === index ? "true" : undefined}
                className={cn(
                  "block w-full overflow-hidden rounded-lg border bg-[#111] transition-colors",
                  i === index ? "border-ej-bone" : "border-ej-line hover:border-ej-bone/60"
                )}
              >
                <img src={printifyImage(src, 200)} alt="" loading="lazy" decoding="async" className="aspect-square w-full object-cover" onError={onImageError} />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
};

export default ProductGallery;
