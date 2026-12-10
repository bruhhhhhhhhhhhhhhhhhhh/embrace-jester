import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { X } from "lucide-react";
import { useCartState } from "@/components/cart/cart";
import MiniHand from "@/components/deck/MiniHand";
import { onDealt, type Dealt } from "@/lib/hand";
import { printifyImage } from "@/lib/images";
import { formatMoney } from "@/lib/money";
import { prefersReducedMotion } from "@/lib/motion";
import { FREE_SHIPPING_FROM } from "@/lib/shop";

const SHOW_MS = 6500;

/**
 * "Add to hand" throws the card into your hand: a fanned hand rises at the bottom of the screen
 * with the two next steps. It never blocks the page and hides itself.
 */
const HandToast = () => {
  const { items, count, subtotal } = useCartState();
  const [dealt, setDealt] = useState<Dealt | null>(null);
  const [open, setOpen] = useState(false);
  const handRef = useRef<HTMLDivElement>(null);
  const timer = useRef<number>();
  const paused = useRef(false);
  const location = useLocation();

  useEffect(
    () =>
      onDealt((next) => {
        setDealt(next);
        setOpen(true);
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => !paused.current && setOpen(false), SHOW_MS);
        // The thrown card: a copy of the product image flies from the button into the hand.
        if (!next.from || prefersReducedMotion()) return;
        requestAnimationFrame(() => {
          const target = handRef.current?.getBoundingClientRect();
          if (!target || !next.from) return;
          const ghost = document.createElement("img");
          ghost.src = printifyImage(next.image, 200);
          ghost.alt = "";
          ghost.setAttribute("aria-hidden", "true");
          const w = 64;
          const h = 90;
          Object.assign(ghost.style, {
            position: "fixed",
            left: `${next.from.left + next.from.width / 2 - w / 2}px`,
            top: `${next.from.top + next.from.height / 2 - h / 2}px`,
            width: `${w}px`,
            height: `${h}px`,
            objectFit: "cover",
            borderRadius: "8px",
            border: "2px solid #efe9df",
            boxShadow: "0 16px 40px rgba(0,0,0,.6)",
            zIndex: "95",
            pointerEvents: "none",
          });
          document.body.appendChild(ghost);
          const dx = target.left + 24 - (next.from.left + next.from.width / 2);
          const dy = target.top + 20 - (next.from.top + next.from.height / 2);
          const animation = ghost.animate(
            [
              { transform: "translate(0,0) rotate(0deg) scale(1)", opacity: 1 },
              { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 90}px) rotate(-14deg) scale(1.05)`, opacity: 1, offset: 0.45 },
              { transform: `translate(${dx}px, ${dy}px) rotate(8deg) scale(.45)`, opacity: 0.2 },
            ],
            { duration: 650, easing: "cubic-bezier(.2,.9,.1,1)" }
          );
          animation.onfinish = () => ghost.remove();
          animation.oncancel = () => ghost.remove();
        });
      }),
    []
  );

  useEffect(() => () => window.clearTimeout(timer.current), []);

  // A new page closes it; the bag page has its own hand.
  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  const remaining = Math.max(0, FREE_SHIPPING_FROM - subtotal);
  const visible = open && dealt && count > 0;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-[75] flex justify-center px-3 lg:justify-end lg:px-6 pb-[max(.75rem,env(safe-area-inset-bottom))]">
      <p role="status" aria-live="polite" className="sr-only">
        {visible ? `Added to your hand: ${dealt.name}${dealt.detail ? `, ${dealt.detail}` : ""}. ${count} in your bag.` : ""}
      </p>
      <section
        aria-label="Your hand"
        aria-hidden={!visible}
        onMouseEnter={() => (paused.current = true)}
        onMouseLeave={() => {
          paused.current = false;
          window.clearTimeout(timer.current);
          timer.current = window.setTimeout(() => setOpen(false), 2500);
        }}
        onFocus={() => (paused.current = true)}
        className={`w-full max-w-md rounded-[22px] border border-white/10 bg-ej-felt/95 p-3 shadow-[0_-10px_60px_rgba(0,0,0,.7)] backdrop-blur-xl transition-[transform,opacity] duration-500 [transition-timing-function:var(--ease-deal)] ${
          visible ? "pointer-events-auto translate-y-0 opacity-100" : "translate-y-[130%] opacity-0"
        }`}
      >
        {dealt ? (
          <>
            <div className="flex items-center gap-3">
              <div ref={handRef} className="pl-1">
                <MiniHand items={items} size={36} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-bold text-ej-bone">Added to your hand</p>
                <p className="truncate text-[13px] text-ej-mute">
                  {dealt.name}
                  {dealt.detail ? ` · ${dealt.detail}` : ""}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                tabIndex={visible ? 0 : -1}
                aria-label="Close"
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ej-mute hover:bg-white/5 hover:text-ej-bone"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <p className="num mt-2 px-1 text-[13px] text-ej-mute">
              {remaining > 0 ? (
                <>
                  <b className="text-ej-bone">{formatMoney(remaining)}</b> more for free US shipping
                </>
              ) : (
                <b className="text-ej-bone">Free US shipping unlocked</b>
              )}
            </p>
            <div className="mt-2.5 grid grid-cols-2 gap-2">
              <Link to="/bag" tabIndex={visible ? 0 : -1} className="ej-btn ej-btn-line !min-h-12 !px-3 text-[15px]">
                See hand ({count})
              </Link>
              <Link to="/checkout" tabIndex={visible ? 0 : -1} className="ej-btn ej-btn-red !min-h-12 !px-3 text-[15px]">
                Play your hand
              </Link>
            </div>
          </>
        ) : null}
      </section>
    </div>
  );
};

export default HandToast;
