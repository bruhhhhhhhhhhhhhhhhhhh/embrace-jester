import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import NotificationBar from "@/components/NotificationBar";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import PlayingCard from "@/components/deck/PlayingCard";
import NextDropCard from "@/components/deck/NextDropCard";
import { useCatalog } from "@/components/catalog/catalog";
import CatalogStatus from "@/components/catalog/CatalogStatus";
import { useDeal } from "@/components/motion/useDeal";
import { isNewProduct, toTimestamp } from "@/lib/productFreshness";
import { liveOnly } from "@/lib/hand";
import { CARD_RANKS } from "@/lib/shop";
import { cn } from "@/lib/utils";

const CATEGORY_LABELS: Record<string, string> = {
  all: "The deck",
  new: "New",
  hoodies: "Hoodies",
  tees: "Tees",
  bottoms: "Bottoms",
  outerwear: "Outerwear",
  accessories: "Accessories",
};

const useMedia = (query: string) => {
  const [match, setMatch] = useState(() => typeof window !== "undefined" && window.matchMedia(query).matches);
  useEffect(() => {
    const media = window.matchMedia(query);
    const onChange = () => setMatch(media.matches);
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, [query]);
  return match;
};

type SortKey = "featured" | "newest" | "price-asc" | "price-desc";

const Shop = () => {
  const params = useParams();
  const category = (params.category ?? "all").toLowerCase();
  const { products, loading } = useCatalog();
  const [sort, setSort] = useState<SortKey>("featured");
  const gridRef = useRef<HTMLUListElement>(null);
  const narrow = useMedia("(max-width: 639px)");

  const catalogue = useMemo(() => liveOnly(products), [products]);

  const categories = useMemo(() => {
    const present = new Set(catalogue.map((product) => product.category).filter(Boolean) as string[]);
    return ["all", ...Object.keys(CATEGORY_LABELS).filter((key) => present.has(key))];
  }, [catalogue]);

  const shown = useMemo(() => {
    const filtered =
      category === "all"
        ? catalogue
        : category === "new"
          ? catalogue.filter((product) => isNewProduct(product.createdAt))
          : catalogue.filter((product) => product.category === category);
    const next = [...filtered];
    if (sort === "newest") next.sort((a, b) => toTimestamp(b.createdAt) - toTimestamp(a.createdAt));
    if (sort === "price-asc") next.sort((a, b) => a.price - b.price);
    if (sort === "price-desc") next.sort((a, b) => b.price - a.price);
    return next;
  }, [catalogue, category, sort]);

  useDeal(gridRef, { from: "center", key: `${category}-${sort}-${shown.length}` });

  const label = CATEGORY_LABELS[category] ?? "Shop";

  return (
    <div className="min-h-screen">
      <NotificationBar />
      <Header />
      <main id="main" className="mx-auto max-w-7xl px-5 pb-24 pt-10 lg:px-8 lg:pt-16">
        <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-3">
          <div>
            <h1 className="font-display text-[52px] leading-none text-ej-bone lg:text-[96px]">{label}.</h1>
            <p className="mt-3 max-w-md text-[16px] leading-relaxed text-ej-mute">
              Heavyweight tees, printed when you order. Tap <span className="font-semibold text-ej-bone">+</span> on a card to add it in
              your size.
            </p>
          </div>
          <p className="num pb-1 text-[14px] text-ej-mute" aria-hidden="true">
            {shown.length} {shown.length === 1 ? "card" : "cards"}
          </p>
        </div>

        <div className="sticky top-[60px] z-30 -mx-5 mt-8 flex items-center justify-between gap-3 border-y border-white/[0.06] bg-ej-black/85 px-5 py-2.5 backdrop-blur-xl lg:top-[76px] lg:mx-0 lg:rounded-full lg:border lg:px-2.5">
          <nav aria-label="Categories">
            <ul className="no-scrollbar flex gap-2 overflow-x-auto">
              {categories.map((key) => {
                const active = key === category;
                return (
                  <li key={key}>
                    <Link
                      to={key === "all" ? "/shop" : `/shop/${key}`}
                      aria-current={active ? "page" : undefined}
                      className="ej-chip"
                    >
                      {key === "all" ? "All" : CATEGORY_LABELS[key]}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
          <div className="flex items-center gap-2">
            <label htmlFor="shop-sort" className="sr-only text-[14px] text-ej-mute sm:not-sr-only">
              Sort
            </label>
            <select
              id="shop-sort"
              value={sort}
              onChange={(event) => setSort(event.target.value as SortKey)}
              className="h-11 max-w-[150px] rounded-full border border-ej-field bg-ej-black px-3.5 text-[14px] font-semibold text-ej-bone focus:border-ej-bone sm:max-w-none"
            >
              <option value="featured">Featured</option>
              <option value="newest">Newest</option>
              <option value="price-asc">Price: low to high</option>
              <option value="price-desc">Price: high to low</option>
            </select>
          </div>
        </div>

        <CatalogStatus className="mt-6" />
        <p className="sr-only" role="status">
          {loading && !shown.length ? "Loading products" : `${shown.length} products`}
        </p>

        <h2 className="sr-only">Products</h2>
        {shown.length ? (
          <ul ref={gridRef} className="mt-10 grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 lg:grid-cols-4 lg:gap-x-6 lg:gap-y-10">
            {shown.map((product, index) => (
              <li key={product.id} data-deal>
                <PlayingCard
                  product={product}
                  rank={CARD_RANKS[index % CARD_RANKS.length]}
                  priority={index < 4}
                  compact={narrow}
                  sizes="(min-width: 1024px) 22vw, (min-width: 640px) 30vw, 46vw"
                />
              </li>
            ))}
            <li data-deal>
              <NextDropCard compact={narrow} />
            </li>
          </ul>
        ) : loading ? (
          <div className="mt-10 grid grid-cols-2 gap-x-3 sm:grid-cols-3 lg:grid-cols-4 lg:gap-x-6" aria-hidden="true">
            {[0, 1].map((key) => (
              <div key={key} className="aspect-[5/7] animate-pulse rounded-card border border-ej-line bg-ej-card" />
            ))}
          </div>
        ) : (
          <div className="mt-10 rounded-3xl border border-white/[0.07] bg-ej-felt px-6 py-14 text-center">
            <h2 className="font-display text-[32px] text-ej-bone">Nothing in this suit yet.</h2>
            <p className="mt-2 text-[15px] text-ej-mute">Drop 01 is on the way. Get the alert, or see the rest of the deck.</p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link to="/shop" className="ej-btn ej-btn-bone">
                See all
              </Link>
              <Link to="/#drop-01" className={cn("ej-btn ej-btn-line")}>
                Drop 01 alerts
              </Link>
            </div>
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
};

export default Shop;
