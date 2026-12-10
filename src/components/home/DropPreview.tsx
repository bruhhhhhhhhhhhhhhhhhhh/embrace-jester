import { useEffect, useRef, useState } from "react";
import DropAlertForm from "@/components/DropAlertForm";
import GarmentFlat from "@/components/home/GarmentFlat";
import { CardIndex } from "@/components/deck/PlayingCard";
import { DROP_01, dropPrint } from "@/data/drop01";
import { prefersReducedMotion } from "@/lib/motion";

const RANKS = ["K", "Q", "J", "10", "9", "A"];

/**
 * Drop 01 as a spread of six cards. They lie face down and turn over one by one when the spread
 * scrolls into view. Not for sale yet, and every card says so.
 */
const DropPreview = () => {
  const spreadRef = useRef<HTMLUListElement>(null);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    if (prefersReducedMotion()) {
      setRevealed(true);
      return;
    }
    const el = spreadRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setRevealed(true);
        io.disconnect();
      },
      { threshold: 0.2 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <section
      id="drop-01"
      aria-labelledby="drop-title"
      className="relative scroll-mt-16 overflow-hidden border-y border-white/5 bg-[radial-gradient(90%_60%_at_50%_0%,#2a0d13_0%,#150b0c_45%,#0d0c0b_100%)] py-16 lg:py-28"
    >
      <div className="mx-auto max-w-7xl px-5 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,420px)] lg:items-end lg:gap-16">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-ej-red-text/40 bg-ej-red/10 px-3 py-1 text-[13px] font-semibold text-ej-red-text">
              Not on sale yet
            </p>
            <h2 id="drop-title" className="mt-4 font-display text-[44px] leading-[0.98] text-ej-bone lg:text-[88px]">
              Drop 01: The Court.
            </h2>
            <p className="mt-4 max-w-[48ch] text-[16px] leading-relaxed text-ej-mute lg:text-[17px]">
              Six new cards in black, bone and red. Small run, printed to order. The alert list gets the link before anyone else.
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-ej-black/60 p-5 backdrop-blur">
            <DropAlertForm source="drop-01" cta="Notify me" />
          </div>
        </div>

        <ul
          ref={spreadRef}
          aria-label="Drop 01 designs, not on sale yet"
          className="mt-12 grid grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-3 lg:mt-16 lg:gap-x-6 lg:gap-y-12 xl:grid-cols-6 xl:gap-x-5"
        >
          {DROP_01.map((piece, index) => {
            const light = piece.fill.toLowerCase() === "#efe9df";
            return (
              <li key={piece.slug}>
                <figure>
                  <div className="ej-flip">
                    <div
                      className={`ej-flip-inner aspect-[5/7] ${revealed ? "" : "is-flipped"}`}
                      style={{ transitionDelay: `${index * 110}ms` }}
                    >
                      <div
                        className={`ej-face absolute inset-0 overflow-hidden rounded-card border shadow-card ${
                          light ? "ej-stock border-black/10" : "ej-stock-ink border-white/10"
                        }`}
                      >
                        <CardIndex rank={RANKS[index]} tone={light ? "ink" : "bone"} className="left-2.5 top-2" />
                        <CardIndex rank={RANKS[index]} tone={light ? "ink" : "bone"} className="bottom-2 right-2.5 hidden rotate-180 sm:flex" />
                        <div className="absolute inset-x-[9%] top-[15%]">
                          <GarmentFlat
                            kind={piece.kind}
                            fill={piece.fill}
                            print={{ src: dropPrint(piece.slug) }}
                            placement={piece.placement}
                            className="mx-auto block h-auto w-full"
                          />
                        </div>
                        <span
                          className={`absolute bottom-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full px-2.5 py-1 text-[12px] font-bold ${
                            light ? "bg-ej-black text-ej-bone" : "bg-ej-bone text-ej-black"
                          }`}
                        >
                          Not on sale yet
                        </span>
                      </div>
                      <div aria-hidden="true" className="ej-face ej-face-back ej-back rounded-card shadow-card" />
                    </div>
                  </div>
                  <figcaption className="mt-3.5">
                    <p className="flex flex-wrap items-baseline justify-between gap-x-3">
                      <span className="text-[16px] font-bold text-ej-bone">{piece.name}</span>
                      <span className="text-[13px] text-ej-mute">{piece.garment}</span>
                    </p>
                    <p className="mt-1 text-[14px] leading-snug text-ej-mute">{piece.line}</p>
                  </figcaption>
                </figure>
              </li>
            );
          })}
        </ul>
        <p className="mt-10 text-[14px] text-ej-mute">Drawn as flats. Real photos when the samples land.</p>
      </div>
    </section>
  );
};

export default DropPreview;
