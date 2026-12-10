import { useEffect, type RefObject } from "react";
import { prefersReducedMotion } from "@/lib/motion";

type DealOptions = {
  /** Where the deck sits, relative to the container: its bottom centre, or its centre. */
  from?: "bottom" | "center";
  stagger?: number;
  /** Re-deal when this changes (for example the filter). */
  key?: string | number;
};

/**
 * Deals the container's [data-deal] children like cards: they start as a pile at the deck point
 * and fly to their places on a spring when the container scrolls into view (any fan rotation sits on
 * an inner element). GSAP loads on demand; with reduced motion nothing moves.
 */
export const useDeal = (ref: RefObject<HTMLElement>, { from = "bottom", stagger = 0.07, key }: DealOptions = {}) => {
  useEffect(() => {
    const root = ref.current;
    if (!root || prefersReducedMotion()) return;
    let cancelled = false;
    let revert = () => {};
    import("gsap").then(({ gsap }) => {
      if (cancelled || !ref.current) return;
      const cards = Array.from(root.querySelectorAll<HTMLElement>("[data-deal]"));
      if (!cards.length) return;
      const box = root.getBoundingClientRect();
      const deckX = box.left + box.width / 2;
      const deckY = from === "bottom" ? box.top + box.height + 40 : box.top + box.height / 2;
      const ctx = gsap.context(() => {
        cards.forEach((card, index) => {
          const r = card.getBoundingClientRect();
          gsap.set(card, {
            x: deckX - (r.left + r.width / 2),
            y: deckY - (r.top + r.height / 2),
            rotation: ((index * 37) % 13) - 6,
            scale: 0.9,
            transformOrigin: "50% 60%",
          });
        });
      }, root);
      const deal = () =>
        ctx.add(() => {
          gsap.to(cards, {
            x: 0,
            y: 0,
            scale: 1,
            rotation: 0,
            duration: 0.85,
            ease: "back.out(1.25)",
            stagger,
            clearProps: "transform",
          });
        });
      const io = new IntersectionObserver(
        ([entry]) => {
          if (!entry.isIntersecting) return;
          io.disconnect();
          deal();
        },
        { threshold: 0.15 }
      );
      io.observe(root);
      revert = () => {
        io.disconnect();
        ctx.revert();
      };
    });
    return () => {
      cancelled = true;
      revert();
    };
  }, [ref, from, stagger, key]);
};
