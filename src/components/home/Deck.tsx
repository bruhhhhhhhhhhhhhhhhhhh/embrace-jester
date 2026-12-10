import { Link } from "react-router-dom";
import { ArrowRight, CreditCard, RefreshCcw, Truck } from "lucide-react";
import { useCatalog } from "@/components/catalog/catalog";
import ProductCard from "@/components/ProductCard";
import JesterMark from "@/components/brand/JesterMark";
import { CARD_RANKS } from "@/lib/shop";

const PROMISES = [
  { icon: Truck, title: "Free US shipping over $100", body: "$8 standard under that." },
  { icon: CreditCard, title: "Apple Pay, Google Pay, Link", body: "Secure checkout by Stripe." },
  { icon: RefreshCcw, title: "Misprints replaced free", body: "Report within 30 days of delivery." },
];

const SoonCard = ({ wide }: { wide: boolean }) => (
  <Link
    to="/#drop-01"
    className={`group flex h-full flex-col focus-visible:outline-offset-4 ${wide ? "col-span-2 sm:col-span-1" : ""}`}
  >
    <div className={`relative flex ${wide ? "aspect-[2/1] sm:aspect-[4/5]" : "aspect-[4/5]"} flex-col items-center justify-center overflow-hidden border border-ej-line bg-[radial-gradient(circle_at_50%_42%,#3a1219_0,#141312_70%)] p-4 text-center transition-colors group-hover:border-ej-bone/60`}>
      <span aria-hidden="true" className="absolute left-2.5 top-2 font-display text-[26px] leading-none text-ej-bone">
        ?
      </span>
      <JesterMark className={`h-auto ${wide ? "w-[22%] sm:w-[42%]" : "w-[42%]"}`} ink="#efe9df" bell="#c8102e" ground="#141312" />
      <p className="label mt-4 text-[11px] text-ej-bone">Coming soon</p>
    </div>
    <h3 className="mt-3 text-[14px] font-semibold normal-case tracking-normal text-ej-bone sm:text-[15px]">
      Drop 01: The Court
    </h3>
    <p className="mt-1 inline-flex items-center gap-1 text-[14px] font-bold text-ej-bone underline decoration-ej-bone/40 underline-offset-4 group-hover:decoration-ej-bone">
      Get alerts <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
    </p>
  </Link>
);

/** The live catalog, dealt as cards. Two-up on phones. */
const Deck = () => {
  const { products, loading } = useCatalog();
  // Only the real catalogue. The static fallback list in src/data has placeholder prices.
  const live = products.filter((product) => product.source === "printify" && product.status !== "draft");

  return (
    <section id="deck" aria-labelledby="deck-title" className="scroll-mt-16 bg-ej-black px-5 py-14 lg:px-8 lg:py-24">
      <div className="mx-auto max-w-7xl">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
          <div>
            <p className="label text-ej-mute">Available now</p>
            <h2 id="deck-title" className="mt-2 font-display text-[48px] font-normal normal-case leading-none tracking-normal text-ej-bone lg:text-[72px]">
              The Deck
            </h2>
          </div>
          <p className="max-w-sm text-[15px] leading-relaxed text-ej-mute">
            Heavyweight blanks, printed when you order. Nothing sits in a warehouse getting mid.
          </p>
        </div>

        <div className={`mt-8 grid grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-3 sm:gap-x-4 lg:mt-12 lg:gap-x-6 ${live.length + 1 <= 3 ? "lg:grid-cols-3" : "lg:grid-cols-4"}`}>
          {loading && !live.length
            ? [0, 1].map((key) => (
                <div key={key} aria-hidden="true">
                  <div className="aspect-[4/5] animate-pulse border border-ej-line bg-ej-card" />
                  <div className="mt-3 h-4 w-3/4 bg-ej-card" />
                  <div className="mt-2 h-4 w-1/3 bg-ej-card" />
                </div>
              ))
            : null}
          {live.map((product, index) => (
            <ProductCard
              key={product.id}
              product={product}
              rank={CARD_RANKS[index % CARD_RANKS.length]}
              priority={index < 2}
            />
          ))}
          <SoonCard wide={live.length % 2 === 0} />
        </div>
        {loading && !live.length ? <p role="status" className="sr-only">Loading products</p> : null}

        <div className="mt-10 flex justify-center">
          <Link
            to="/shop"
            className="label inline-flex h-12 items-center gap-3 border border-ej-bone px-7 text-ej-bone transition-colors hover:bg-ej-bone hover:text-ej-black"
          >
            Shop all
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        <ul className="mt-14 grid gap-px border border-ej-line bg-ej-line sm:grid-cols-3">
          {PROMISES.map(({ icon: Icon, title, body }) => (
            <li key={title} className="flex items-start gap-4 bg-ej-black p-5">
              <Icon className="mt-0.5 h-5 w-5 shrink-0 text-ej-bone" aria-hidden="true" />
              <div>
                <p className="text-[15px] font-semibold text-ej-bone">{title}</p>
                <p className="mt-0.5 text-[14px] text-ej-mute">{body}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
};

export default Deck;
