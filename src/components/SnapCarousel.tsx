import { Children, type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";

type SnapCarouselProps = {
  label: string;
  children: ReactNode;
  /** Width of one slide, as Tailwind classes. */
  slideClassName?: string;
  className?: string;
  /** Extra content on the left of the button row (e.g. a heading). */
  header?: ReactNode;
};

/**
 * Swipe on phones, buttons everywhere. Nothing moves on its own.
 * Keyboard: Tab to a button, or focus the track and use arrow keys.
 */
const SnapCarousel = ({ label, children, slideClassName, className, header }: SnapCarouselProps) => {
  const trackRef = useRef<HTMLDivElement>(null);
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(false);
  const slides = Children.toArray(children);

  const update = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    setAtStart(el.scrollLeft <= 4);
    setAtEnd(el.scrollLeft + el.clientWidth >= el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    update();
    const el = trackRef.current;
    if (!el) return;
    el.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      el.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [update]);

  const step = (direction: 1 | -1) => {
    const el = trackRef.current;
    const first = el?.firstElementChild as HTMLElement | null;
    if (!el || !first) return;
    const gap = parseFloat(getComputedStyle(el).columnGap || "0") || 0;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: direction * (first.offsetWidth + gap), behavior: reduce ? "auto" : "smooth" });
  };

  const buttonClass =
    "inline-flex h-11 w-11 items-center justify-center border border-ej-bone/70 text-ej-bone transition-colors hover:bg-ej-bone hover:text-ej-black disabled:cursor-not-allowed disabled:border-ej-line disabled:text-ej-mute disabled:hover:bg-transparent";

  return (
    <section aria-roledescription="carousel" aria-label={label} className={className}>
      <div className="mb-5 flex items-end justify-between gap-4">
        <div className="min-w-0">{header}</div>
        <div className="flex shrink-0 gap-2">
          <button type="button" className={buttonClass} onClick={() => step(-1)} disabled={atStart} aria-label="Previous">
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          </button>
          <button type="button" className={buttonClass} onClick={() => step(1)} disabled={atEnd} aria-label="Next">
            <ArrowRight className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </div>
      <div
        ref={trackRef}
        tabIndex={0}
        role="group"
        aria-label={`${label}: use arrow keys to scroll`}
        onKeyDown={(event) => {
          if (event.key === "ArrowRight") {
            event.preventDefault();
            step(1);
          }
          if (event.key === "ArrowLeft") {
            event.preventDefault();
            step(-1);
          }
        }}
        className="-mx-5 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-5 px-5 pb-2 [scrollbar-width:none] focus-visible:outline-offset-[-2px] sm:gap-4 lg:-mx-8 lg:scroll-px-8 lg:px-8 [&::-webkit-scrollbar]:hidden"
      >
        {slides.map((slide, index) => (
          <div
            key={index}
            role="group"
            aria-roledescription="slide"
            aria-label={`${index + 1} of ${slides.length}`}
            className={cn("shrink-0 snap-start", slideClassName)}
          >
            {slide}
          </div>
        ))}
      </div>
    </section>
  );
};

export default SnapCarousel;
