import { useRef } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { useCatalog } from "@/components/catalog/catalog";
import PlayingCard from "@/components/deck/PlayingCard";
import NextDropCard from "@/components/deck/NextDropCard";
import { useDeal } from "@/components/motion/useDeal";
import { liveOnly } from "@/lib/hand";
import { CARD_RANKS } from "@/lib/shop";

/** Everything on sale now, dealt as a hand you swipe. The last card points at the next drop. */
const TheHand = () => {
  const { products, loading } = useCatalog();
  const live = liveOnly(products);
  const rowRef = useRef<HTMLUListElement>(null);
  useDeal(rowRef, { key: live.length, from: "center" });
  const fan = (index: number, total: number) => (index - (total - 1) / 2) * 3;
  const total = live.length + 1;

  return (
    <section id="deck" aria-labelledby="hand-title" className="relative scroll-mt-16 py-16 lg:py-28">
      <div className="mx-auto max-w-7xl px-5 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
          <div>
            <h2 id="hand-title" className="font-display text-[40px] leading-[1] text-ej-bone lg:text-[72px]">
              Your opening hand.
            </h2>
            <p className="mt-3 max-w-[44ch] text-[16px] leading-relaxed text-ej-mute lg:text-[17px]">
              Everything on sale right now. Tap <span className="font-semibold text-ej-bone">+</span> to turn a card over and add
              it in your size without leaving the page.
            </p>
          </div>
          <Link to="/shop" className="ej-link hidden min-h-11 items-center gap-2 text-[15px] font-semibold text-ej-bone md:inline-flex">
            See the whole deck <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>

      <ul
        ref={rowRef}
        aria-label="Products on sale"
        className="no-scrollbar mt-10 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-8 pt-4 lg:mx-auto lg:mt-14 lg:max-w-7xl lg:justify-center lg:gap-8 lg:overflow-visible lg:px-8"
      >
        {loading && !live.length
          ? [0, 1].map((key) => (
              <li key={key} aria-hidden="true" className="w-[72vw] max-w-[300px] shrink-0 snap-center lg:w-[300px]">
                <div className="aspect-[5/7] animate-pulse rounded-card border border-ej-line bg-ej-card" />
              </li>
            ))
          : null}
        {live.map((product, index) => (
          <li key={product.id} data-deal className="w-[72vw] max-w-[300px] shrink-0 snap-center lg:w-[300px]">
            <div className="lg:rotate-[var(--fan)]" style={{ ["--fan" as string]: `${fan(index, total)}deg` }}>
              <PlayingCard
                product={product}
                rank={CARD_RANKS[index % CARD_RANKS.length]}
                priority={index < 2}
                sizes="(min-width: 1024px) 300px, 72vw"
              />
            </div>
          </li>
        ))}
        <li data-deal className="w-[72vw] max-w-[300px] shrink-0 snap-center lg:w-[300px]">
          <div className="lg:rotate-[var(--fan)]" style={{ ["--fan" as string]: `${fan(live.length, total)}deg` }}>
            <NextDropCard />
          </div>
        </li>
      </ul>
      {loading && !live.length ? <p role="status" className="sr-only">Loading products</p> : null}

      <div className="px-5 md:hidden">
        <Link to="/shop" className="ej-btn ej-btn-line w-full">
          See the whole deck <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
};

export default TheHand;
