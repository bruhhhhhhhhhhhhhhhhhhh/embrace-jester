import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, CreditCard, Lock, Minus, Plus, RefreshCcw, Truck } from "lucide-react";
import { useCart } from "@/components/cart/cart";
import { useCatalog } from "@/components/catalog/catalog";
import { formatMoney } from "@/lib/money";
import NotificationBar from "@/components/NotificationBar";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import Logo from "@/components/brand/Logo";
import MiniHand from "@/components/deck/MiniHand";
import { printifyImage } from "@/lib/images";
import { liveOnly } from "@/lib/hand";
import { FREE_SHIPPING_FROM, PRODUCTION_LINE, shippingFor } from "@/lib/shop";
import { legal } from "@/config/legal";
import { cn } from "@/lib/utils";

const MAX_QTY = 10; // same cap as api/_shared.ts

/** The bag is your hand: the cards you hold, fanned, and one button to play them. */
const Cart = () => {
  const { items, count, subtotal, remove, setQty } = useCart();
  const { products } = useCatalog();
  const navigate = useNavigate();
  const shipping = shippingFor(subtotal);
  const total = subtotal + shipping;
  const remaining = Math.max(0, FREE_SHIPPING_FROM - subtotal);
  const progress = Math.min(100, Math.round((subtotal / FREE_SHIPPING_FROM) * 100));
  const summaryRef = useRef<HTMLDivElement>(null);
  const [barVisible, setBarVisible] = useState(false);
  const [announcement, setAnnouncement] = useState("");

  useEffect(() => {
    const target = summaryRef.current;
    if (!target) return;
    const observer = new IntersectionObserver(([entry]) => setBarVisible(!entry.isIntersecting));
    observer.observe(target);
    return () => observer.disconnect();
  }, [items.length]);

  useEffect(() => {
    const root = document.documentElement;
    const mobile = window.matchMedia("(max-width: 767px)").matches;
    root.style.scrollPaddingBottom = barVisible && mobile ? "110px" : "";
    return () => {
      root.style.scrollPaddingBottom = "";
    };
  }, [barVisible]);

  const drawCard = () => {
    const live = liveOnly(products);
    if (!live.length) navigate("/shop");
    else navigate(`/product/${live[Math.floor(Math.random() * live.length)].id}`);
  };

  const stepButton =
    "inline-flex h-11 w-11 items-center justify-center rounded-full text-ej-bone transition-colors hover:bg-white/[0.07] disabled:cursor-not-allowed disabled:text-ej-line";
  const mid = (items.length - 1) / 2;

  return (
    <div className="min-h-screen">
      <NotificationBar />
      <Header />
      <main id="main" className={cn("mx-auto max-w-6xl px-5 pb-20 pt-10 lg:px-8 lg:pt-14", barVisible && items.length && "pb-36 md:pb-20")}>
        <div className="flex items-end justify-between gap-4 lg:justify-start lg:gap-6">
          <h1 className="font-display text-[52px] leading-none text-ej-bone lg:text-[88px]">Your hand.</h1>
          {items.length ? (
            <p className="num pb-1.5 text-[14px] text-ej-mute">{count === 1 ? "1 card" : `${count} cards`}</p>
          ) : null}
        </div>

        <p className="sr-only" role="status" aria-live="polite">
          {announcement}
        </p>

        {!items.length ? (
          <div className="mt-10 grid items-center gap-10 rounded-[28px] border border-white/[0.07] bg-ej-felt/70 px-6 py-14 text-center md:grid-cols-[auto_1fr] md:px-14 md:text-left">
            <div className="ej-back mx-auto flex aspect-[5/7] w-36 items-center justify-center rounded-card shadow-card md:w-44" aria-hidden="true">
              <span className="flex h-[58%] w-[64%] items-center justify-center rounded-[50%] border-2 border-ej-bone bg-[#120f0e]">
                <Logo variant="face" label="" className="h-[60%] text-ej-bone" />
              </span>
            </div>
            <div>
              <h2 className="font-display text-[34px] leading-tight text-ej-bone lg:text-[44px]">No cards in your hand yet.</h2>
              <p className="mt-3 max-w-sm text-[16px] text-ej-mute md:max-w-md">Even the jester wears something. Draw one, or look at the whole deck.</p>
              <div className="mt-7 flex flex-wrap items-center justify-center gap-x-5 gap-y-3 md:justify-start">
                <button type="button" onClick={drawCard} className="ej-btn ej-btn-bone">
                  <span className="ej-suit" aria-hidden="true" />
                  Draw a card
                </button>
                <Link to="/shop" className="ej-link inline-flex min-h-11 items-center text-[15px] font-semibold text-ej-bone">
                  See the deck
                </Link>
              </div>
            </div>
          </div>
        ) : (
          <>
            {/* The hand, fanned. */}
            <div aria-hidden="true" className="relative mx-auto mt-2 h-[168px] max-w-md lg:-mt-[150px] lg:mr-0 lg:h-[220px] lg:w-[420px]">
              {items.slice(0, 7).map((item, index) => (
                <span
                  key={item.variantKey}
                  className="ej-fan-card ej-stock-ink absolute bottom-0 left-1/2 block w-[112px] overflow-hidden rounded-[10px] border border-white/15 shadow-card lg:w-[140px]"
                  style={{
                    ["--x" as string]: `${(index - mid) * Math.min(92, 300 / Math.max(1, items.length))}px`,
                    ["--r" as string]: `${(index - mid) * 8}deg`,
                    ["--d" as string]: `${index * 70}ms`,
                  }}
                >
                  <span className="relative m-1.5 mb-0 block aspect-square overflow-hidden rounded-[7px] bg-[#0a0909]">
                    <img src={printifyImage(item.image, 200)} alt="" className="h-full w-full object-cover" />
                  </span>
                  <span className="num block truncate px-2 pb-2 pt-1.5 text-[11px] font-bold text-ej-bone">
                    {[item.size, formatMoney(item.price)].filter(Boolean).join(" · ")}
                  </span>
                </span>
              ))}
            </div>

            <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-12">
              <section aria-labelledby="lines-title">
                <h2 id="lines-title" className="sr-only">
                  Cards in your hand
                </h2>

                <div className="rounded-2xl border border-white/[0.07] bg-ej-felt/70 p-4">
                  <p className="num text-[15px] text-ej-bone">
                    {remaining > 0 ? (
                      <>
                        <strong>{formatMoney(remaining)}</strong> away from free US shipping.
                      </>
                    ) : (
                      <>Free shipping unlocked. The court approves.</>
                    )}
                  </p>
                  <div
                    className="mt-3 h-2 overflow-hidden rounded-full bg-ej-line"
                    role="progressbar"
                    aria-label="Progress to free shipping"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={progress}
                  >
                    <div className="h-full rounded-full bg-ej-red transition-[width] duration-500" style={{ width: `${progress}%` }} />
                  </div>
                </div>

                <ul className="mt-3 grid gap-3">
                  {items.map((item) => {
                    const options = [item.color, item.size].filter(Boolean).join(" · ");
                    return (
                      <li key={item.variantKey} className="ej-stock-ink flex gap-4 rounded-2xl border border-white/[0.07] p-3 shadow-card">
                        <Link to={`/product/${item.id}`} className="shrink-0" tabIndex={-1} aria-hidden="true">
                          <span className="block h-[118px] w-[84px] overflow-hidden rounded-[10px] border border-white/10 bg-[#0a0909]">
                            <img src={printifyImage(item.image, 400)} alt="" className="h-full w-full object-cover" loading="lazy" />
                          </span>
                        </Link>
                        <div className="flex min-w-0 flex-1 flex-col py-0.5">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <Link to={`/product/${item.id}`} className="text-[15px] font-bold leading-snug text-ej-bone hover:underline">
                                {item.name}
                              </Link>
                              {options ? <p className="mt-1 text-[14px] text-ej-mute">{options}</p> : null}
                            </div>
                            <p className="num shrink-0 text-[15px] font-bold text-ej-bone">{formatMoney(item.price * item.quantity)}</p>
                          </div>
                          <div className="mt-auto flex items-center justify-between gap-3 pt-2">
                            <div className="inline-flex items-center rounded-full border border-ej-field" role="group" aria-label={`Quantity for ${item.name}`}>
                              <button
                                type="button"
                                className={stepButton}
                                onClick={() => {
                                  if (item.quantity <= 1) {
                                    remove(item.variantKey);
                                    setAnnouncement(`${item.name} removed from your hand`);
                                  } else {
                                    setQty(item.variantKey, item.quantity - 1);
                                    setAnnouncement(`Quantity ${item.quantity - 1}`);
                                  }
                                }}
                                aria-label={item.quantity <= 1 ? `Remove ${item.name}` : `Decrease quantity of ${item.name}`}
                              >
                                <Minus className="h-4 w-4" aria-hidden="true" />
                              </button>
                              <span className="num w-7 text-center text-[15px] font-semibold text-ej-bone" aria-live="off">
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                className={stepButton}
                                disabled={item.quantity >= MAX_QTY}
                                onClick={() => {
                                  setQty(item.variantKey, item.quantity + 1);
                                  setAnnouncement(`Quantity ${item.quantity + 1}`);
                                }}
                                aria-label={`Increase quantity of ${item.name}`}
                              >
                                <Plus className="h-4 w-4" aria-hidden="true" />
                              </button>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                remove(item.variantKey);
                                setAnnouncement(`${item.name} removed from your hand`);
                              }}
                              className="inline-flex min-h-11 items-center px-1 text-[14px] text-ej-mute underline underline-offset-4 hover:text-ej-bone"
                            >
                              Remove<span className="sr-only"> {item.name}</span>
                            </button>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
                <Link to="/shop" className="ej-link mt-4 inline-flex min-h-11 items-center gap-2 text-[15px] font-semibold text-ej-bone">
                  Draw more from the deck
                </Link>
              </section>

              <aside aria-labelledby="summary-title" className="lg:sticky lg:top-24 lg:self-start">
                <div ref={summaryRef} className="rounded-[22px] border border-white/10 bg-ej-felt p-5 shadow-card">
                  <h2 id="summary-title" className="text-[17px] font-bold text-ej-bone">
                    Summary
                  </h2>
                  <dl className="num mt-4 space-y-2.5 text-[15px]">
                    <div className="flex justify-between">
                      <dt className="text-ej-mute">Subtotal</dt>
                      <dd className="font-semibold text-ej-bone">{formatMoney(subtotal)}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-ej-mute">Shipping (US standard)</dt>
                      <dd className="font-semibold text-ej-bone">{shipping ? formatMoney(shipping) : "Free"}</dd>
                    </div>
                    <div className="flex justify-between border-t border-white/[0.08] pt-3 text-[18px]">
                      <dt className="font-bold text-ej-bone">Total</dt>
                      <dd className="font-extrabold text-ej-bone">{formatMoney(total)}</dd>
                    </div>
                  </dl>
                  <Link to="/checkout" className="ej-btn ej-btn-red mt-5 !min-h-14 w-full text-[17px]">
                    <Lock className="h-4 w-4" aria-hidden="true" />
                    Play your hand
                  </Link>
                  <ul className="mt-4 space-y-3 text-[13px] leading-snug text-ej-mute">
                    <li className="flex gap-2.5">
                      <CreditCard className="mt-0.5 h-4 w-4 shrink-0 text-ej-bone" aria-hidden="true" />
                      <span>Apple Pay, Google Pay, Link or card on the next screen, secured by Stripe. You add your address there.</span>
                    </li>
                    <li className="flex gap-2.5">
                      <Truck className="mt-0.5 h-4 w-4 shrink-0 text-ej-bone" aria-hidden="true" />
                      <span>{PRODUCTION_LINE}</span>
                    </li>
                    <li className="flex gap-2.5">
                      <RefreshCcw className="mt-0.5 h-4 w-4 shrink-0 text-ej-bone" aria-hidden="true" />
                      <span>
                        Misprints and damage replaced free within {legal.returnPolicy.defectReportWindowDays} days.{" "}
                        <Link to="/returns" className="text-ej-bone underline underline-offset-2">
                          Returns policy
                        </Link>
                      </span>
                    </li>
                  </ul>
                </div>
              </aside>
            </div>
          </>
        )}
      </main>
      <Footer />

      {items.length ? (
        <aside
          aria-label="Quick checkout"
          className={cn(
            "fixed inset-x-0 bottom-0 z-30 rounded-t-[22px] border-t border-white/10 bg-ej-felt/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-12px_40px_rgba(0,0,0,.6)] backdrop-blur-xl transition-transform duration-300 md:hidden",
            barVisible ? "translate-y-0" : "pointer-events-none translate-y-full"
          )}
          aria-hidden={!barVisible}
        >
          <div className="flex items-center gap-3 px-4 py-3">
            <MiniHand items={items} size={30} max={4} />
            <div className="min-w-0 flex-1">
              <p className="text-[12px] text-ej-mute">Total</p>
              <p className="num text-[17px] font-extrabold text-ej-bone">{formatMoney(total)}</p>
            </div>
            <Link to="/checkout" tabIndex={barVisible ? 0 : -1} className="ej-btn ej-btn-red !min-h-12 !px-5 text-[15px]">
              Play your hand
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </aside>
      ) : null}
    </div>
  );
};

export default Cart;
