import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { prefersReducedMotion, scrollToTarget } from "@/lib/motion";

const STRIPS = 8;

/**
 * Page change = a short riffle: the screen is covered by card edges that interleave away (about 450ms).
 * Purely visual, never takes clicks, skipped with reduced motion. Also puts the new page at the top
 * (or at its #section).
 */
const Shuffle = () => {
  const { pathname, hash } = useLocation();
  const first = useRef(true);
  const [run, setRun] = useState(0);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (!hash) scrollToTarget(0, { immediate: true });
    if (!prefersReducedMotion()) setRun((value) => value + 1);
  }, [pathname, hash]);

  useEffect(() => {
    if (!run) return;
    const timer = window.setTimeout(() => setRun(0), 800);
    return () => window.clearTimeout(timer);
  }, [run]);

  if (!run) return null;
  return (
    <div key={run} aria-hidden="true" className="pointer-events-none fixed inset-0 z-[80] flex">
      {Array.from({ length: STRIPS }, (_, index) => (
        <span
          key={index}
          className="ej-riffle relative h-full flex-1"
          style={{
            animationDelay: `${(index % 2 ? STRIPS - index : index) * 28}ms`,
            ["--dir" as string]: index % 2 ? "100%" : "-100%",
          }}
        />
      ))}
    </div>
  );
};

export default Shuffle;
