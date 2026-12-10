import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, CreditCard, Lock, Minus, Plus, RefreshCcw } from "lucide-react";
import { useCart } from "@/components/cart/cart";
import { formatMoney } from "@/lib/money";
import NotificationBar from "@/components/NotificationBar";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import JesterMark from "@/components/brand/JesterMark";
import { printifyImage } from "@/lib/images";
import { EXPRESS_LINE, FREE_SHIPPING_FROM, shippingFor } from "@/lib/shop";
import { legal } from "@/config/legal";
import { cn } from "@/lib/utils";

const MAX_QTY = 10; // same cap as api/_shared.ts

const Cart = () => {
  const { items, count, subtotal, remove, setQty } = useCart();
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
    root.style.scrollPaddingBottom = barVisible && mobile ? "96px" : "";
    return () => {
      root.style.scrollPaddingBottom = "";
    };
  }, [barVisible]);

  const stepButton =
    "inline-flex h-11 w-11 items-center justify-center text-ej-bone transition-colors hover:bg-white/5 disabled:cursor-not-allowed disabled:text-ej-line";

  return (
    <div className="min-h-screen bg-ej-black">
      <NotificationBar />
      <Header />
      <main id="main" className={cn("mx-auto max-w-6xl px-5 pb-16 pt-8 lg:px-8 lg:pt-12", barVisible && items.length && "pb-28 md:pb-16")}>
        <div className="flex items-end justify-between gap-4">
          <h1 className="font-display text-[48px] font-normal normal-case leading-none tracking-normal text-ej-bone lg:text-[64px]">
            Your cart
          </h1>
          {items.length ? (
            <p className="pb-1 text-[14px] text-ej-mute">{count === 1 ? "1 item" : `${count} items`}</p>
          ) : null}
        </div>

        <p className="sr-only" role="status" aria-live="polite">{announcement}</p>

        {!items.length ? (
          <div className="mt-10 flex flex-col items-center border border-ej-line bg-ej-card px-6 py-16 text-center">
            <JesterMark className="h-16 w-16" ink="#efe9df" bell="#c8102e" ground="#141312" />
            <h2 className="mt-6 text-[20px] font-bold normal-case tracking-normal text-ej-bone">Nothing in here yet.</h2>
            <p className="mt-2 max-w-xs text-[15px] text-ej-mute">Even the jester wears something. Start with the deck.</p>
            <Link
              to="/shop"
              className="label mt-8 inline-flex h-12 items-center gap-3 bg-ej-red px-7 text-white transition-colors hover:bg-ej-red-hover"
            >
              Shop the deck
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        ) : (
          <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-14">
            <section aria-labelledby="lines-title">
              <h2 id="lines-title" className="sr-only">Items</h2>

              <div className="border border-ej-line bg-ej-card p-4">
                <p className="text-[14px] text-ej-bone">
                  {remaining > 0 ? (
                    <>
                      You're <strong>{formatMoney(remaining)}</strong> away from free US shipping.
                    </>
                  ) : (
                    <>Free shipping unlocked. The court approves.</>
                  )}
                </p>
                <div
                  className="mt-3 h-1.5 bg-ej-line"
                  role="progressbar"
                  aria-label="Progress to free shipping"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={progress}
                >
                  <div className="h-full bg-ej-red transition-[width] duration-300" style={{ width: `${progress}%` }} />
                </div>
              </div>

              <ul className="mt-2 divide-y divide-ej-line border-b border-ej-line">
                {items.map((item) => {
                  const options = [item.color, item.size].filter(Boolean).join(" · ");
                  return (
                    <li key={item.variantKey} className="flex gap-4 py-5">
                      <Link to={`/product/${item.id}`} className="shrink-0" tabIndex={-1} aria-hidden="true">
                        <img
                          src={printifyImage(item.image, 400)}
                          alt=""
                          className="h-28 w-24 border border-ej-line bg-[#111] object-cover"
                          loading="lazy"
                        />
                      </Link>
                      <div className="flex min-w-0 flex-1 flex-col">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <Link to={`/product/${item.id}`} className="text-[15px] font-semibold leading-snug text-ej-bone hover:underline">
                              {item.name}
                            </Link>
                            {options ? <p className="mt-1 text-[14px] text-ej-mute">{options}</p> : null}
                          </div>
                          <p className="shrink-0 text-[15px] font-bold text-ej-bone">{formatMoney(item.price * item.quantity)}</p>
                        </div>
                        <div className="mt-auto flex items-center justify-between gap-3 pt-3">
                          <div className="inline-flex items-center border border-ej-field" role="group" aria-label={`Quantity for ${item.name}`}>
                            <button
                              type="button"
                              className={stepButton}
                              onClick={() => {
                                if (item.quantity <= 1) {
                                  remove(item.variantKey);
                                  setAnnouncement(`${item.name} removed from cart`);
                                } else {
                                  setQty(item.variantKey, item.quantity - 1);
                                  setAnnouncement(`Quantity ${item.quantity - 1}`);
                                }
                              }}
                              aria-label={item.quantity <= 1 ? `Remove ${item.name}` : `Decrease quantity of ${item.name}`}
                            >
                              <Minus className="h-4 w-4" aria-hidden="true" />
                            </button>
                            <span className="w-8 text-center text-[15px] font-semibold tabular-nums text-ej-bone" aria-live="off">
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
                              setAnnouncement(`${item.name} removed from cart`);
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
              <Link to="/shop" className="mt-3 inline-flex min-h-11 items-center gap-2 text-[14px] font-semibold text-ej-bone underline decoration-ej-bone/40 underline-offset-4 hover:decoration-ej-bone">
                Keep shopping
              </Link>
            </section>

            <aside aria-labelledby="summary-title" className="lg:sticky lg:top-24 lg:self-start">
              <div ref={summaryRef} className="border border-ej-line bg-ej-card p-5">
                <h2 id="summary-title" className="label text-ej-bone">Order summary</h2>
                <dl className="mt-4 space-y-2.5 text-[15px]">
                  <div className="flex justify-between">
                    <dt className="text-ej-mute">Subtotal</dt>
                    <dd className="font-semibold text-ej-bone">{formatMoney(subtotal)}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-ej-mute">Shipping</dt>
                    <dd className="font-semibold text-ej-bone">{shipping ? formatMoney(shipping) : "Free"}</dd>
                  </div>
                  <div className="flex justify-between border-t border-ej-line pt-3 text-[17px]">
                    <dt className="font-semibold text-ej-bone">Total</dt>
                    <dd className="font-bold text-ej-bone">{formatMoney(total)}</dd>
                  </div>
                </dl>
                <Link
                  to="/checkout"
                  className="label mt-5 inline-flex h-14 w-full items-center justify-center gap-2.5 bg-ej-red text-[13px] text-white transition-colors hover:bg-ej-red-hover"
                >
                  <Lock className="h-4 w-4" aria-hidden="true" />
                  Check out
                </Link>
                <ul className="mt-4 space-y-3 text-[13px] leading-snug text-ej-mute">
                  <li className="flex gap-2.5">
                    <CreditCard className="mt-0.5 h-4 w-4 shrink-0 text-ej-bone" aria-hidden="true" />
                    <span>{EXPRESS_LINE} You add your address on the next step.</span>
                  </li>
                  <li className="flex gap-2.5">
                    <RefreshCcw className="mt-0.5 h-4 w-4 shrink-0 text-ej-bone" aria-hidden="true" />
                    <span>
                      Misprints and damage replaced free within {legal.returnPolicy.defectReportWindowDays} days.{" "}
                      <Link to="/returns" className="text-ej-bone underline underline-offset-2">Returns policy</Link>
                    </span>
                  </li>
                </ul>
              </div>
            </aside>
          </div>
        )}
      </main>
      <Footer />

      {items.length ? (
        <aside
          aria-label="Quick checkout"
          className={cn(
            "fixed inset-x-0 bottom-0 z-30 border-t border-ej-line bg-ej-black/95 pb-[env(safe-area-inset-bottom)] backdrop-blur transition-transform duration-200 md:hidden",
            barVisible ? "translate-y-0" : "pointer-events-none translate-y-full"
          )}
          aria-hidden={!barVisible}
        >
          <div className="flex items-center gap-4 px-4 py-3">
            <div className="min-w-0 flex-1">
              <p className="text-[13px] text-ej-mute">Total</p>
              <p className="text-[17px] font-bold text-ej-bone">{formatMoney(total)}</p>
            </div>
            <Link
              to="/checkout"
              tabIndex={barVisible ? 0 : -1}
              className="label inline-flex h-12 items-center gap-2 bg-ej-red px-6 text-[12px] text-white"
            >
              <Lock className="h-4 w-4" aria-hidden="true" />
              Check out
            </Link>
          </div>
        </aside>
      ) : null}
    </div>
  );
};

export default Cart;
