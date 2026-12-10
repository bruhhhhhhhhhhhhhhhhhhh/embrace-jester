import { useEffect, useState } from "react";

const QUERY = "(prefers-reduced-motion: reduce)";

export const prefersReducedMotion = () =>
  typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia(QUERY).matches;

/** True when the visitor asked for less motion. Cards then cut instead of moving. */
export const useReducedMotion = () => {
  const [reduce, setReduce] = useState(prefersReducedMotion);
  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const media = window.matchMedia(QUERY);
    const onChange = () => setReduce(media.matches);
    media.addEventListener?.("change", onChange);
    return () => media.removeEventListener?.("change", onChange);
  }, []);
  return reduce;
};

type LenisLike = {
  scrollTo: (target: number | string | HTMLElement, options?: { immediate?: boolean; offset?: number; duration?: number }) => void;
  stop: () => void;
  start: () => void;
};

let lenisInstance: LenisLike | null = null;
export const setLenis = (instance: LenisLike | null) => {
  lenisInstance = instance;
};
export const getLenis = () => lenisInstance;

/** Scroll to a target through Lenis when it runs, natively otherwise. */
export const scrollToTarget = (target: HTMLElement | number, opts: { immediate?: boolean } = {}) => {
  const reduce = prefersReducedMotion();
  const lenis = getLenis();
  if (lenis) {
    lenis.scrollTo(target, { immediate: opts.immediate || reduce, offset: typeof target === "number" ? 0 : -72 });
    return;
  }
  if (typeof target === "number") window.scrollTo({ top: target, behavior: opts.immediate || reduce ? "auto" : "smooth" });
  else target.scrollIntoView({ behavior: opts.immediate || reduce ? "auto" : "smooth", block: "start" });
};
