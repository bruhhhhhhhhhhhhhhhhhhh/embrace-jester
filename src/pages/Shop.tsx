import { useMemo, useState } from "react";
import { Link, NavLink, useParams } from "react-router-dom";
import NotificationBar from "@/components/NotificationBar";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import ProductCard from "@/components/ProductCard";
import { useCatalog } from "@/components/catalog/catalog";
import CatalogStatus from "@/components/catalog/CatalogStatus";
import { isNewProduct, toTimestamp } from "@/lib/productFreshness";
import { CARD_RANKS } from "@/lib/shop";
import { cn } from "@/lib/utils";

const CATEGORY_LABELS: Record<string, string> = {
  all: "The Deck",
  new: "New",
  hoodies: "Hoodies",
  tees: "Tees",
  bottoms: "Bottoms",
  outerwear: "Outerwear",
  accessories: "Accessories",
};

type SortKey = "featured" | "newest" | "price-asc" | "price-desc";

const Shop = () => {
  const params = useParams();
  const category = (params.category ?? "all").toLowerCase();
  const { products, loading } = useCatalog();
  const [sort, setSort] = useState<SortKey>("featured");

  // Only the real catalogue; the static fallback list has placeholder prices.
  const catalogue = useMemo(
    () => products.filter((product) => product.source === "printify" && product.status !== "draft"),
    [products]
  );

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

  const label = CATEGORY_LABELS[category] ?? "Shop";

  return (
    <div className="min-h-screen bg-ej-black">
      <NotificationBar />
      <Header />
      <main id="main" className="mx-auto max-w-7xl px-5 pb-20 pt-8 lg:px-8 lg:pt-12">
        <p className="label text-ej-mute">Shop</p>
        <h1 className="mt-2 font-display text-[52px] font-normal normal-case leading-none tracking-normal text-ej-bone lg:text-[80px]">
          {label}
        </h1>
        <p className="mt-3 max-w-md text-[15px] leading-relaxed text-ej-mute">
          Heavyweight blanks, printed to order. Free US shipping over $100.
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-y border-ej-line py-3">
          <nav aria-label="Categories">
            <ul className="flex flex-wrap gap-2">
              {categories.map((key) => (
                <li key={key}>
                  <NavLink
                    to={key === "all" ? "/shop" : `/shop/${key}`}
                    end
                    className={({ isActive }) =>
                      cn(
                        "label inline-flex h-10 items-center border px-4 text-[12px] transition-colors",
                        isActive
                          ? "border-ej-bone bg-ej-bone text-ej-black"
                          : "border-ej-line text-ej-bone hover:border-ej-bone/60"
                      )
                    }
                  >
                    {key === "all" ? "All" : CATEGORY_LABELS[key]}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
          <div className="flex items-center gap-3">
            <label htmlFor="shop-sort" className="text-[14px] text-ej-mute">
              Sort
            </label>
            <select
              id="shop-sort"
              value={sort}
              onChange={(event) => setSort(event.target.value as SortKey)}
              className="h-10 border border-ej-field bg-ej-black px-3 text-[14px] text-ej-bone focus:border-ej-bone"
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
          <div className="mt-8 grid grid-cols-2 gap-x-3 gap-y-10 sm:grid-cols-3 lg:grid-cols-4 lg:gap-x-6">
            {shown.map((product, index) => (
              <ProductCard
                key={product.id}
                product={product}
                rank={CARD_RANKS[index % CARD_RANKS.length]}
                priority={index < 4}
              />
            ))}
          </div>
        ) : loading ? (
          <div className="mt-8 grid grid-cols-2 gap-x-3 sm:grid-cols-3 lg:grid-cols-4 lg:gap-x-6" aria-hidden="true">
            {[0, 1].map((key) => (
              <div key={key} className="aspect-[4/5] animate-pulse border border-ej-line bg-ej-card" />
            ))}
          </div>
        ) : (
          <div className="mt-10 border border-ej-line bg-ej-card px-6 py-14 text-center">
            <h2 className="text-[20px] font-bold normal-case tracking-normal text-ej-bone">Nothing in this suit yet.</h2>
            <p className="mt-2 text-[15px] text-ej-mute">Drop 01 is on the way. Get the alert, or see the rest of the deck.</p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link to="/shop" className="label inline-flex h-12 items-center bg-ej-bone px-6 text-ej-black">
                See all
              </Link>
              <Link to="/#drop-01" className="label inline-flex h-12 items-center border border-ej-bone px-6 text-ej-bone">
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
