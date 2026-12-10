import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useCatalog } from "@/components/catalog/catalog";
import FlipHeadline from "@/components/hero/FlipHeadline";
import type { CardFace, FoilCard } from "@/components/hero/foilCard";
import { CardIndex } from "@/components/deck/PlayingCard";
import { useReducedMotion } from "@/lib/motion";
import { liveOnly } from "@/lib/hand";
import { cardImages, printifyImage } from "@/lib/images";
import { CARD_RANKS } from "@/lib/shop";
import { trackConversionEvent, trackConversionEventOnce } from "@/lib/conversion";

const HEADLINE: Record<CardFace, string> = {
  // Straight apostrophes: Bodoni's curly one is a detached ball at this size.
  over: "It's over.",
  back: "We're so back.",
};

/**
 * True only for hardware WebGL. Software rendering (SwiftShader, llvmpipe) stalls a phone's main
 * thread for seconds, so those devices keep the still card, which flips and tilts the same way.
 * `?foil=force` turns the foil on anyway, for screen recordings on machines without a GPU.
 */
const webglWorks = () => {
  try {
    if (new URLSearchParams(window.location.search).get("foil") === "force") return true;
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl", { failIfMajorPerformanceCaveat: true });
    if (!gl) return false;
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    const renderer = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "";
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return !/swiftshader|llvmpipe|software/i.test(renderer);
  } catch {
    return false;
  }
};

type GyroEvent = typeof DeviceOrientationEvent & { requestPermission?: () => Promise<string> };

/** The first three cards of the deck peek up from the bottom edge, pulling the thumb down. */
const PeekHand = () => {
  const { products } = useCatalog();
  const live = liveOnly(products).slice(0, 2);
  const spread = [-1, 0, 1];
  return (
    <nav className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-[104px] lg:h-[150px]" aria-label="From the deck">
      {live.map((product, index) => {
        const { front } = cardImages(product);
        const fan = spread[index];
        return (
          <Link
            key={product.id}
            to={`/product/${product.id}`}
            className="ej-peek ej-stock-ink pointer-events-auto absolute bottom-0 left-1/2 block w-[112px] overflow-hidden rounded-[10px] border border-white/10 shadow-card lg:w-[150px]"
            style={{
              ["--x" as string]: `${fan * 76}px`,
              ["--y" as string]: "56%",
              ["--r" as string]: `${fan * 9}deg`,
              ["--d" as string]: `${700 + index * 110}ms`,
            }}
          >
            <span className="relative m-1.5 mb-0 block aspect-square overflow-hidden rounded-[7px] bg-[#0a0909]">
              <img src={printifyImage(front, 200)} alt="" width={200} height={200} loading="lazy" decoding="async" className="h-full w-full object-cover" />
              <CardIndex rank={CARD_RANKS[index]} className="left-1 top-1 origin-top-left scale-75 rounded-lg bg-ej-black/75 px-1.5 pb-1.5 pt-1" />
            </span>
            <span className="block truncate px-2 py-1.5 text-[11px] font-bold text-ej-bone">{product.name}</span>
          </Link>
        );
      })}
      <Link
        to="/#drop-01"
        className="ej-peek ej-back pointer-events-auto absolute bottom-0 left-1/2 block aspect-[5/7] w-[112px] rounded-[10px] shadow-card lg:w-[150px]"
        style={{
          ["--x" as string]: `${spread[live.length] * 76}px`,
          ["--y" as string]: "56%",
          ["--r" as string]: `${spread[live.length] * 9}deg`,
          ["--d" as string]: `${700 + live.length * 110}ms`,
        }}
      >
        <span className="absolute left-1/2 top-4 -translate-x-1/2 whitespace-nowrap rounded-full bg-ej-black px-2.5 py-1 text-[11px] font-bold text-ej-bone">
          Drop 01
        </span>
        <span className="sr-only">: the coming drop</span>
      </Link>
    </nav>
  );
};

/**
 * The first screen: one card, alive. It is the logo, the joke and the first thing you touch.
 * A still image paints first (it is the LCP); the WebGL foil card loads after, only when it can run
 * and the visitor has not asked for reduced motion.
 */
const Hero = () => {
  const reduce = useReducedMotion();
  const navigate = useNavigate();
  const { products } = useCatalog();
  const [face, setFace] = useState<CardFace>(reduce ? "back" : "over");
  const [gl, setGl] = useState(false);
  const [hinted, setHinted] = useState(false);
  const stageRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const boxRef = useRef<HTMLButtonElement>(null);
  const cardRef = useRef<FoilCard | null>(null);
  const flips = useRef(0);
  const gyroAsked = useRef(false);

  useEffect(() => {
    trackConversionEventOnce("hero_impression:deck", "hero_impression");
  }, []);

  // The joke plays once by itself: "It's over." spins to "We're so back.".
  useEffect(() => {
    if (reduce) return;
    const timer = window.setTimeout(() => {
      if (flips.current === 0) setFace("back");
      setHinted(true);
    }, 2100);
    return () => window.clearTimeout(timer);
  }, [reduce]);

  // Load the WebGL card after first paint, when the browser is idle.
  useEffect(() => {
    if (reduce || !webglWorks()) return;
    let cancelled = false;
    const idle = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
    const start = () => {
      import("@/components/hero/foilCard").then(async ({ createFoilCard }) => {
        if (cancelled || !canvasRef.current || !stageRef.current || !boxRef.current) return;
        const card = await createFoilCard({
          canvas: canvasRef.current,
          stage: stageRef.current,
          box: boxRef.current,
          initial: boxRef.current.dataset.face === "over" ? "over" : "back",
          onReady: () => {
            if (!cancelled) setGl(true);
          },
        });
        if (cancelled) {
          card?.destroy();
          return;
        }
        cardRef.current = card;
        const current = boxRef.current?.dataset.face as CardFace | undefined;
        if (current) card?.setFace(current);
      });
    };
    if (idle) idle(start, { timeout: 1500 });
    else window.setTimeout(start, 600);
    return () => {
      cancelled = true;
      cardRef.current?.destroy();
      cardRef.current = null;
    };
  }, [reduce]);

  useEffect(() => {
    cardRef.current?.setFace(face);
  }, [face]);

  const flip = useCallback(() => {
    flips.current += 1;
    setFace((value) => (value === "over" ? "back" : "over"));
    setHinted(true);
    // iOS asks once before the card may follow the phone's tilt.
    const Gyro = (window as Window & { DeviceOrientationEvent?: GyroEvent }).DeviceOrientationEvent;
    if (!gyroAsked.current && Gyro?.requestPermission) {
      gyroAsked.current = true;
      Gyro.requestPermission().catch(() => undefined);
    }
  }, []);

  // Still card: tilt toward the pointer, foil follows.
  const onPointerMove = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (gl || reduce || event.pointerType !== "mouse") return;
    const el = event.currentTarget;
    const rect = el.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width;
    const y = (event.clientY - rect.top) / rect.height;
    el.style.transform = `rotateX(${(0.5 - y) * 14}deg) rotateY(${(x - 0.5) * 16}deg)`;
    el.style.setProperty("--mx", String(x));
  };
  const onPointerLeave = (event: React.PointerEvent<HTMLButtonElement>) => {
    event.currentTarget.style.transform = "";
  };

  const drawCard = () => {
    const live = liveOnly(products);
    trackConversionEvent("hero_cta_click");
    if (!live.length) {
      navigate("/shop");
      return;
    }
    navigate(`/product/${live[Math.floor(Math.random() * live.length)].id}`);
  };

  return (
    <section
      ref={stageRef}
      aria-labelledby="hero-title"
      className="relative isolate -mt-[61px] min-h-[100svh] overflow-hidden pt-[61px] lg:-mt-[69px] lg:min-h-0 lg:pt-[69px] bg-[radial-gradient(120%_70%_at_50%_30%,#1f1b18_0%,#110f0e_55%,#0a0909_100%)] lg:bg-[radial-gradient(70%_80%_at_70%_45%,#221d19_0%,#110f0e_55%,#0a0909_100%)]"
    >
      <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 h-full w-full" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(90%_60%_at_50%_40%,transparent_50%,rgba(0,0,0,.55)_100%)]" />

      <div className="relative mx-auto grid max-w-7xl px-5 pb-[118px] pt-3 lg:min-h-[calc(100svh-69px)] lg:grid-cols-[minmax(0,1.15fr)_minmax(0,.85fr)] lg:items-center lg:gap-10 lg:px-8 lg:pb-[150px] lg:pt-4">
        <div className="relative flex flex-col items-center lg:order-2">
          <p
            aria-hidden="true"
            className={`mb-2 self-end text-[12px] font-medium text-ej-mute transition-opacity duration-500 lg:hidden ${hinted ? "opacity-100" : "opacity-0"}`}
          >
            Tap the card to flip it
          </p>
          <button
            ref={boxRef}
            type="button"
            onClick={flip}
            onPointerMove={onPointerMove}
            onPointerLeave={onPointerLeave}
            data-face={face}
            aria-label={face === "over" ? "Flip the card. It's over" : "Flip the card. We're so back"}
            className="ej-hero-card relative aspect-[5/7] h-[min(38svh,330px)] focus-visible:outline-offset-8 lg:h-[min(56vh,540px)]"
          >
            <span
              className={`absolute inset-0 block transition-opacity duration-300 ${gl ? "opacity-0" : "opacity-100"} ${reduce ? "" : "ej-deal-in"}`}
            >
              <span className="ej-hero-card-art absolute inset-0 block overflow-hidden rounded-[5.2%/3.7%] shadow-[0_30px_60px_-20px_rgba(0,0,0,.85),0_10px_20px_rgba(0,0,0,.4)]">
                <img
                  src="/brand/card-front-560.webp"
                  srcSet="/brand/card-front-360.webp 360w, /brand/card-front-560.webp 560w, /brand/card-front-800.webp 800w"
                  sizes="(min-width: 1024px) 430px, 240px"
                  width={560}
                  height={784}
                  alt=""
                  {...{ fetchpriority: "high" }}
                  decoding="async"
                  className="h-full w-full object-cover"
                />
                <span className="ej-foil ej-foil-card" style={{ ["--foil" as string]: 0.85 }} />
              </span>
            </span>
          </button>
          <p
            aria-hidden="true"
            className={`mt-4 hidden text-[13px] font-medium text-ej-mute transition-opacity duration-500 lg:block ${hinted ? "opacity-100" : "opacity-0"}`}
          >
            Click the card to flip it
          </p>
        </div>

        <div className="relative z-20 mt-6 lg:order-1 lg:mt-0">
          <Link to="/#drop-01" className="group inline-flex min-h-8 items-center gap-2.5 text-[14px] font-medium text-ej-mute">
            <span className="h-[7px] w-[7px] rounded-full bg-ej-red-text shadow-[0_0_0_4px_rgba(255,59,79,.18)]" aria-hidden="true" />
            <span>
              <b className="font-bold text-ej-bone">Drop 01</b> is in the works ·{" "}
              <span className="underline decoration-ej-bone/30 underline-offset-4 group-hover:decoration-ej-bone">get the alert</span>
            </span>
          </Link>
          <h1 id="hero-title" className="mt-2 font-display text-[clamp(40px,12.2vw,50px)] leading-[1.02] text-ej-bone lg:text-[clamp(72px,7.2vw,112px)] lg:leading-[0.98]">
            <FlipHeadline text={HEADLINE[face]} still={reduce} />
          </h1>
          <p className="mt-3 max-w-[32ch] text-[16px] leading-[1.42] text-ej-mute lg:mt-6 lg:text-[19px]">
            Heavyweight tees, printed when you order. For men who rated themselves, then laughed.
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3 lg:mt-9">
            <button type="button" onClick={drawCard} className="ej-btn ej-btn-bone">
              <span className="ej-suit" aria-hidden="true" />
              Draw a card
              {reduce ? null : <span className="ej-shine" aria-hidden="true" />}
            </button>
            <Link to="/shop" className="ej-link inline-flex min-h-11 items-center text-[15px] font-semibold text-ej-bone">
              See the deck
            </Link>
          </div>
          <p className="mt-5 hidden text-[14px] text-ej-mute lg:block">Free US shipping over $100 · Apple Pay, Google Pay and Link at checkout</p>
        </div>
      </div>

      <PeekHand />
    </section>
  );
};

export default Hero;
