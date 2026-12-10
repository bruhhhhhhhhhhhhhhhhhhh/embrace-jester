import { useEffect } from "react";
import { prefersReducedMotion, setLenis } from "@/lib/motion";

/**
 * Lenis smooth scroll for wheel and trackpad. Touch keeps the phone's own scroll.
 * Off with reduced motion. Pauses while a dialog locks the page (Radix sets data-scroll-locked).
 */
const SmoothScroll = () => {
  useEffect(() => {
    if (prefersReducedMotion()) return;
    let cancelled = false;
    let cleanup = () => {};
    import("lenis").then(({ default: Lenis }) => {
      if (cancelled) return;
      const lenis = new Lenis({ lerp: 0.11, wheelMultiplier: 1, smoothWheel: true, anchors: false });
      setLenis(lenis);
      let frame = 0;
      const raf = (time: number) => {
        lenis.raf(time);
        frame = requestAnimationFrame(raf);
      };
      frame = requestAnimationFrame(raf);
      const observer = new MutationObserver(() => {
        if (document.body.hasAttribute("data-scroll-locked")) lenis.stop();
        else lenis.start();
      });
      observer.observe(document.body, { attributes: true, attributeFilter: ["data-scroll-locked"] });
      cleanup = () => {
        cancelAnimationFrame(frame);
        observer.disconnect();
        lenis.destroy();
        setLenis(null);
      };
    });
    return () => {
      cancelled = true;
      cleanup();
    };
  }, []);
  return null;
};

export default SmoothScroll;
