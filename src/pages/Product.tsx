import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowRight, CreditCard, RefreshCcw, Ruler, Truck } from "lucide-react";
import PlayingCard from "@/components/deck/PlayingCard";
import { emitDealt } from "@/lib/hand";
import NotificationBar from "@/components/NotificationBar";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import ProductGallery from "@/components/product/ProductGallery";
import { useCatalog } from "@/components/catalog/catalog";
import { useCartActions } from "@/components/cart/cart";
import { toast } from "@/components/ui/sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { formatMoney } from "@/lib/money";
import { trackViewItem } from "@/lib/analytics";
import { trackConversionEvent, trackConversionEventOnce } from "@/lib/conversion";
import { printifyImage, sizeChartImage, sortGallery } from "@/lib/images";
import {
  CARD_RANKS,
  EXPRESS_LINE,
  PRODUCTION_LINE,
  RETURNS_LINE,
  enabledVariants,
  findVariant,
  isSoldOut,
  priceRange,
  splitDescription,
} from "@/lib/shop";
import { legal } from "@/config/legal";
import { cn } from "@/lib/utils";

const DESCRIPTION_OVERRIDES: Record<string, string> = {
  "698841b54c4363802b0db7e3":
    "Heavyweight garment-dyed tee with a relaxed fit, clean drape, and front graphic. Available in sizes S-4XL.",
};

const COLLAPSED_SWATCHES = 14;

const PageShell = ({ children }: { children: React.ReactNode }) => (
  <div className="min-h-screen">
    <NotificationBar />
    <Header />
    {children}
    <Footer />
  </div>
);

const Product = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { products, loading } = useCatalog();
  const { add } = useCartActions();
  const product = useMemo(
    () => products.find((item) => item.id === id || item.aliases?.includes(id ?? "")),
    [id, products]
  );

  const [colour, setColour] = useState("");
  const [size, setSize] = useState("");
  const [sizeError, setSizeError] = useState(false);
  const [showAllColours, setShowAllColours] = useState(false);
  const [barVisible, setBarVisible] = useState(false);
  const buyRef = useRef<HTMLDivElement>(null);
  const sizeGroupRef = useRef<HTMLFieldSetElement>(null);
  const trackedRef = useRef<string | null>(null);

  const variants = useMemo(() => (product ? enabledVariants(product) : []), [product]);

  // Default colour: the one in the main photo, so the first image matches the swatch.
  useEffect(() => {
    if (!product) return;
    const fromImage = Object.entries(product.colorImageMap ?? {}).find(([, images]) =>
      images.includes(product.image)
    )?.[0];
    setColour(fromImage ?? product.colors?.[0]?.name ?? "");
    setSize(product.sizes?.length === 1 ? product.sizes[0] : "");
    setSizeError(false);
    setShowAllColours(false);
  }, [product]);

  useEffect(() => {
    if (!product || trackedRef.current === product.id) return;
    trackedRef.current = product.id;
    trackViewItem({ id: product.id, name: product.name, price: product.price, quantity: 1, category: product.category });
    trackConversionEventOnce(`pdp_view:${product.id}`, "pdp_view", { productId: product.id });
  }, [product]);

  // Sticky bar on phones whenever the main buy button is off screen.
  useEffect(() => {
    const target = buyRef.current;
    if (!target) return;
    const observer = new IntersectionObserver(([entry]) => setBarVisible(!entry.isIntersecting), {
      rootMargin: "0px 0px -40px 0px",
    });
    observer.observe(target);
    return () => observer.disconnect();
  }, [product]);

  // WCAG 2.4.11: keep focused fields clear of the sticky bar.
  useEffect(() => {
    const root = document.documentElement;
    const mobile = window.matchMedia("(max-width: 767px)").matches;
    root.style.scrollPaddingBottom = barVisible && mobile ? "96px" : "";
    return () => {
      root.style.scrollPaddingBottom = "";
    };
  }, [barVisible]);

  const galleryImages = useMemo(() => {
    if (!product) return [];
    const byColour = colour ? product.colorImageMap?.[colour] : undefined;
    const pool = byColour?.length ? byColour : product.gallery?.length ? product.gallery : [product.image];
    return sortGallery(pool.filter(Boolean)).filter((url) => !url.includes("camera_label=size-chart"));
  }, [product, colour]);

  const coloursAvailable = useMemo(() => {
    if (!product?.colors) return [];
    if (!variants.length) return product.colors;
    const live = new Set(variants.map((variant) => variant.color));
    return product.colors.filter((entry) => live.has(entry.name));
  }, [product, variants]);

  const sizeEnabled = (value: string) =>
    !variants.length || variants.some((variant) => variant.size === value && (!colour || variant.color === colour));

  if (!product) {
    return (
      <PageShell>
        <main id="main" className="mx-auto max-w-xl px-5 py-24 text-center">
          <p className="text-[14px] font-semibold text-ej-mute">{loading ? "Shuffling" : "Not found"}</p>
          <h1 className="mt-3 font-display text-5xl text-ej-bone">
            {loading ? "Dealing the card…" : "This card left the deck."}
          </h1>
          {!loading ? (
            <Link to="/shop" className="ej-btn ej-btn-bone mt-8">
              See the deck
            </Link>
          ) : null}
        </main>
      </PageShell>
    );
  }

  const soldOut = isSoldOut(product);
  const range = priceRange(product);
  const variant = findVariant(product, colour || undefined, size || undefined);
  const exactVariant = size ? variant : undefined;
  const price = exactVariant?.price ? exactVariant.price / 100 : range.min;
  const showFrom = !exactVariant && range.min !== range.max;
  const description = splitDescription(DESCRIPTION_OVERRIDES[product.id] ?? product.description);
  const chart = sizeChartImage(product);
  const visibleColours = showAllColours ? coloursAvailable : coloursAvailable.slice(0, COLLAPSED_SWATCHES);
  const related = products
    .filter((item) => item.id !== product.id && item.source === "printify" && item.status !== "draft")
    .slice(0, 4);
  const selectionLabel = [colour, size].filter(Boolean).join(" · ");

  const addToCart = (from?: HTMLElement | null, silent = false): boolean => {
    if (soldOut) return false;
    if (product.sizes?.length && !size) {
      setSizeError(true);
      sizeGroupRef.current?.scrollIntoView({ block: "center" });
      sizeGroupRef.current?.querySelector<HTMLInputElement>("input:not(:disabled)")?.focus({ preventScroll: true });
      return false;
    }
    if (variants.length && !exactVariant) {
      toast("That colour and size combination isn't available.");
      return false;
    }
    add({
      id: product.id,
      name: product.name,
      price,
      image: galleryImages[0] ?? product.image,
      size: size || undefined,
      color: colour || undefined,
      quantity: 1,
      printify: product.printify
        ? {
            productId: product.id,
            variantId: exactVariant?.id,
            blueprintId: product.printify.blueprintId,
            printProviderId: product.printify.printProviderId,
          }
        : undefined,
    });
    trackConversionEvent("pdp_add_to_cart", { productId: product.id });
    if (!silent) {
      emitDealt({
        name: product.name,
        detail: selectionLabel,
        image: galleryImages[0] ?? product.image,
        from: (from ?? buyRef.current)?.getBoundingClientRect(),
      });
    }
    return true;
  };

  const buyNow = () => {
    if (addToCart(null, true)) navigate("/checkout");
  };

  return (
    <PageShell>
      <main id="main" className={cn("pb-16", barVisible && "pb-28 md:pb-16")}>
        <nav aria-label="Breadcrumb" className="mx-auto max-w-7xl px-5 pt-4 lg:px-8 lg:pt-6">
          <ol className="flex flex-wrap items-center gap-2 text-[13px] text-ej-mute">
            <li><Link to="/" className="inline-flex min-h-6 items-center hover:text-ej-bone">Home</Link></li>
            <li aria-hidden="true">/</li>
            <li><Link to="/shop" className="inline-flex min-h-6 items-center hover:text-ej-bone">The deck</Link></li>
            <li aria-hidden="true">/</li>
            <li aria-current="page" className="max-w-[18ch] truncate text-ej-bone sm:max-w-none">{product.name}</li>
          </ol>
        </nav>

        <div className="mx-auto mt-4 grid max-w-7xl gap-8 lg:mt-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-14 lg:px-8">
          <div className="px-3 lg:sticky lg:top-24 lg:self-start lg:px-0">
            <div className="ej-back relative rounded-[22px] p-[10px] shadow-card lg:p-[14px]">
              <div className="relative overflow-hidden rounded-[14px] bg-[#0a0909]">
                <ProductGallery images={galleryImages} name={product.name} colour={colour} />
              </div>
            </div>
          </div>

          <div className="px-5 lg:px-0">
            <p className="text-[14px] font-semibold text-ej-mute">The deck · Printed when you order</p>
            <h1 className="mt-2 text-balance text-[28px] font-extrabold leading-[1.1] tracking-[-0.02em] text-ej-bone lg:text-[40px]">
              {product.name}
            </h1>

            <div className="mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <p className="num text-[26px] font-extrabold text-ej-bone">
                {showFrom ? <span className="text-[16px] font-medium text-ej-mute">From </span> : null}
                {formatMoney(price)}
              </p>
              <p className="text-[14px] text-ej-mute">
                <Truck className="mr-1.5 inline h-4 w-4 -translate-y-px" aria-hidden="true" />
                Free US shipping over $100
              </p>
            </div>

            {coloursAvailable.length ? (
              <fieldset className="mt-7">
                <legend className="text-[14px] text-ej-mute">
                  Colour: <span className="font-semibold text-ej-bone">{colour || "Choose"}</span>
                </legend>
                <div className="mt-3 flex flex-wrap gap-2">
                  {visibleColours.map((entry) => (
                    <label key={entry.name} className="relative cursor-pointer" title={entry.name}>
                      <input
                        type="radio"
                        name="colour"
                        value={entry.name}
                        checked={colour === entry.name}
                        onChange={() => setColour(entry.name)}
                        className="peer sr-only"
                      />
                      <span
                        className="block h-11 w-11 rounded-full border border-ej-line p-1 transition-colors peer-checked:border-ej-bone peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ej-bone hover:border-ej-bone/60"
                      >
                        <span className="block h-full w-full rounded-full border border-white/15" style={{ backgroundColor: entry.hex }} />
                      </span>
                      <span className="sr-only">{entry.name}</span>
                    </label>
                  ))}
                  {coloursAvailable.length > COLLAPSED_SWATCHES ? (
                    <button
                      type="button"
                      onClick={() => setShowAllColours((value) => !value)}
                      aria-expanded={showAllColours}
                      className="inline-flex h-11 items-center rounded-full border border-ej-line px-4 text-[13px] font-semibold text-ej-bone hover:border-ej-bone/60"
                    >
                      {showAllColours ? "Fewer" : `+${coloursAvailable.length - COLLAPSED_SWATCHES} more`}
                    </button>
                  ) : null}
                </div>
              </fieldset>
            ) : null}

            {product.sizes?.length ? (
              <fieldset ref={sizeGroupRef} className="mt-5" aria-describedby={sizeError ? "size-error" : undefined}>
                <legend className="sr-only">Size</legend>
                <div className="flex min-h-11 items-center justify-between gap-4">
                  <p aria-hidden="true" className="text-[14px] text-ej-mute">
                    Size: <span className="font-semibold text-ej-bone">{size || "Choose one"}</span>
                  </p>
                <Dialog>
                  <DialogTrigger asChild>
                    <button type="button" className="inline-flex min-h-11 items-center gap-1.5 text-[14px] font-semibold text-ej-bone underline decoration-ej-bone/40 underline-offset-4 hover:decoration-ej-bone">
                      <Ruler className="h-4 w-4" aria-hidden="true" />
                      Size guide
                    </button>
                  </DialogTrigger>
                  <DialogContent data-lenis-prevent className="max-h-[90svh] max-w-lg overflow-y-auto rounded-2xl border-ej-line bg-ej-black">
                    <DialogHeader>
                      <DialogTitle className="pr-10 text-left text-xl text-ej-bone">Size guide</DialogTitle>
                      <DialogDescription className="text-left text-ej-mute">
                        Relaxed fit. Between sizes? Size up. We can't swap sizes after printing, so measure a tee you
                        already like and compare.
                      </DialogDescription>
                    </DialogHeader>
                    {chart ? (
                      <img
                        src={printifyImage(chart, 1200)}
                        alt={`Size chart for ${product.name} with chest width and body length for each size`}
                        className="w-full rounded-lg border border-ej-line bg-white"
                        loading="lazy"
                      />
                    ) : (
                      <p className="text-sm text-ej-mute">
                        Measurements for this piece are on the full size guide page.
                      </p>
                    )}
                    <Link to="/size-guide" className="text-sm font-semibold text-ej-bone underline underline-offset-4">
                      Full size guide and how to measure
                    </Link>
                  </DialogContent>
                </Dialog>
                </div>
                <div className="mt-2 grid grid-cols-5 gap-2">
                  {product.sizes.map((value) => {
                    const enabled = sizeEnabled(value);
                    return (
                      <label key={value} className={cn("relative", enabled ? "cursor-pointer" : "cursor-not-allowed")}>
                        <input
                          type="radio"
                          name="size"
                          value={value}
                          checked={size === value}
                          disabled={!enabled}
                          onChange={() => {
                            setSize(value);
                            setSizeError(false);
                          }}
                          className="peer sr-only"
                        />
                        <span
                          className={cn(
                            "num flex h-12 items-center justify-center rounded-xl border text-[15px] font-semibold transition-colors",
                            "peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ej-bone",
                            "peer-checked:border-ej-bone peer-checked:bg-ej-bone peer-checked:text-ej-black",
                            enabled
                              ? "border-ej-field text-ej-bone hover:border-ej-bone"
                              : "border-ej-line text-ej-mute line-through",
                            enabled && sizeError && !size && "border-ej-red-text"
                          )}
                        >
                          {value}
                          {!enabled ? <span className="sr-only"> (unavailable in {colour})</span> : null}
                        </span>
                      </label>
                    );
                  })}
                </div>
                {sizeError ? (
                  <p id="size-error" role="alert" className="mt-2 text-[14px] font-semibold text-ej-red-text">
                    Pick a size first. The jester can't guess.
                  </p>
                ) : null}
              </fieldset>
            ) : null}

            <div ref={buyRef} className="mt-7 grid gap-2">
              <button
                type="button"
                onClick={(event) => addToCart(event.currentTarget)}
                disabled={soldOut}
                className="ej-btn ej-btn-red !min-h-14 w-full text-[16px]"
              >
                {soldOut ? (
                  "Sold out"
                ) : (
                  <>
                    <span className="ej-suit !bg-white" aria-hidden="true" />
                    Add to hand<span aria-hidden="true" className="opacity-60">·</span>
                    <span className="num">{formatMoney(price)}</span>
                  </>
                )}
              </button>
              {!soldOut ? (
                <button
                  type="button"
                  onClick={buyNow}
                  className="ej-btn ej-btn-line w-full"
                >
                  Buy now
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              ) : null}
            </div>

            <ul className="mt-5 space-y-3 rounded-2xl border border-white/[0.07] bg-ej-felt/70 p-4 text-[14px] leading-snug text-ej-mute">
              <li className="flex gap-3">
                <CreditCard className="mt-0.5 h-4 w-4 shrink-0 text-ej-bone" aria-hidden="true" />
                <span>{EXPRESS_LINE}</span>
              </li>
              <li className="flex gap-3">
                <RefreshCcw className="mt-0.5 h-4 w-4 shrink-0 text-ej-bone" aria-hidden="true" />
                <span>
                  {RETURNS_LINE}{" "}
                  <Link to="/returns" className="text-ej-bone underline underline-offset-2">Returns policy</Link>
                </span>
              </li>
              <li className="flex gap-3">
                <Truck className="mt-0.5 h-4 w-4 shrink-0 text-ej-bone" aria-hidden="true" />
                <span>
                  {PRODUCTION_LINE} Shipping is $8, free over $100.
                </span>
              </li>
            </ul>

            <div className="mt-2">
              <details className="group border-b border-ej-line" open>
                <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between text-[16px] font-semibold text-ej-bone [&::-webkit-details-marker]:hidden">
                  Details
                  <span aria-hidden="true" className="text-xl text-ej-mute group-open:hidden">+</span>
                  <span aria-hidden="true" className="hidden text-xl text-ej-mute group-open:inline">−</span>
                </summary>
                <div className="pb-5 text-[15px] leading-relaxed text-ej-mute">
                  {description.lead ? <p>{description.lead}</p> : null}
                  {description.facts.length ? (
                    <ul className="mt-3 list-disc space-y-1 pl-5">
                      {description.facts.map((fact) => (
                        <li key={fact}>{fact}</li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              </details>
              <details className="group border-b border-ej-line">
                <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between text-[16px] font-semibold text-ej-bone [&::-webkit-details-marker]:hidden">
                  Shipping and returns
                  <span aria-hidden="true" className="text-xl text-ej-mute group-open:hidden">+</span>
                  <span aria-hidden="true" className="hidden text-xl text-ej-mute group-open:inline">−</span>
                </summary>
                <div className="space-y-3 pb-5 text-[15px] leading-relaxed text-ej-mute">
                  <p>
                    Made to order through our print partner. Production starts within{" "}
                    {legal.shippingPolicy.processingWindowBusinessDays}; standard delivery takes{" "}
                    {legal.shippingPolicy.standardTransitBusinessDays}. {legal.shippingPolicy.estimatesDisclaimer}
                  </p>
                  <p>{legal.returnPolicy.nonDefectReturnsSummary} {legal.returnPolicy.defectIssueSummary}</p>
                  <p>
                    <Link to="/shipping" className="text-ej-bone underline underline-offset-2">Shipping policy</Link>
                    {" · "}
                    <Link to="/returns" className="text-ej-bone underline underline-offset-2">Returns policy</Link>
                  </p>
                </div>
              </details>
            </div>
          </div>
        </div>

        {related.length ? (
          <section aria-labelledby="related-title" className="mx-auto mt-20 max-w-7xl px-5 lg:px-8">
            <h2 id="related-title" className="font-display text-[40px] leading-none text-ej-bone lg:text-[56px]">
              Complete the hand.
            </h2>
            <div className="mt-8 grid max-w-3xl grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-3 lg:gap-x-6">
              {related.map((item, index) => (
                <PlayingCard key={item.id} product={item} rank={CARD_RANKS[(index + 1) % CARD_RANKS.length]} compact sizes="(min-width: 640px) 240px, 46vw" />
              ))}
            </div>
          </section>
        ) : null}
      </main>

      {!soldOut ? (
        <aside
          aria-label="Quick add to cart"
          className={cn(
            "fixed inset-x-0 bottom-0 z-30 rounded-t-[22px] border-t border-white/10 bg-ej-felt/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-12px_40px_rgba(0,0,0,.6)] backdrop-blur-xl transition-transform duration-300 md:hidden",
            barVisible ? "translate-y-0" : "pointer-events-none translate-y-full"
          )}
          aria-hidden={!barVisible}
        >
          <div className="flex items-center gap-3 px-4 py-3">
            <img
              src={printifyImage(galleryImages[0] ?? product.image, 200)}
              alt=""
              className="h-14 w-10 shrink-0 rounded-md border border-white/10 object-cover"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[14px] font-semibold text-ej-bone">{product.name}</p>
              <p className="num truncate text-[13px] text-ej-mute">
                {formatMoney(price)}
                {selectionLabel ? ` · ${selectionLabel}` : ""}
              </p>
            </div>
            <button
              type="button"
              onClick={(event) => addToCart(event.currentTarget)}
              tabIndex={barVisible ? 0 : -1}
              className="ej-btn ej-btn-red !min-h-12 shrink-0 !px-5 text-[15px]"
            >
              {size || !product.sizes?.length ? "Add to hand" : "Pick a size"}
            </button>
          </div>
        </aside>
      ) : null}
    </PageShell>
  );
};

export default Product;
