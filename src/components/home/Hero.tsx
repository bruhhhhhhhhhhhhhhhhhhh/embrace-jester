import { useEffect } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import JesterMark from "@/components/brand/JesterMark";
import { trackConversionEvent, trackConversionEventOnce } from "@/lib/conversion";

const CardCorner = ({ className }: { className: string }) => (
  <span className={`absolute flex flex-col items-center font-display leading-[0.85] text-ej-bone ${className}`}>
    <span className="text-[34px] lg:text-[48px]">J</span>
    <JesterMark className="mt-1 h-4 w-4 lg:h-5 lg:w-5" ink="#c8102e" bell="#efe9df" ground="transparent" />
  </span>
);

/** One image, one promise, one button. The frame makes the whole screen a jester card. */
const Hero = () => {
  useEffect(() => {
    trackConversionEventOnce("hero_impression:court", "hero_impression");
  }, []);

  return (
    <section aria-labelledby="hero-title" className="relative isolate overflow-hidden bg-ej-black">
      <picture>
        <source
          media="(min-width: 768px)"
          type="image/webp"
          srcSet="/img/hero-wide-960.webp 960w, /img/hero-wide-1600.webp 1600w"
          sizes="100vw"
        />
        <img
          src="/img/hero-tall-600.webp"
          srcSet="/img/hero-tall-400.webp 400w, /img/hero-tall-600.webp 600w"
          sizes="100vw"
          alt="A man in an oversized black coat on a dark street, lit red from one side"
          {...{ fetchpriority: "high" }}
          decoding="async"
          className="absolute inset-0 -z-10 h-full w-full object-cover object-[50%_18%] md:left-auto md:w-[58%] md:object-[50%_30%]"
        />
      </picture>
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgba(11,11,11,0)_30%,rgba(11,11,11,.55)_58%,rgba(11,11,11,.96)_86%)] md:bg-[linear-gradient(90deg,#0b0b0b_0%,#0b0b0b_42%,rgba(11,11,11,.6)_56%,rgba(11,11,11,0)_78%)]"
      />

      <div aria-hidden="true" className="pointer-events-none absolute inset-3 border border-ej-bone/40 lg:inset-6">
        <CardCorner className="left-2.5 top-2 lg:left-4 lg:top-3" />
        <CardCorner className="bottom-2 right-2.5 rotate-180 lg:bottom-3 lg:right-4" />
      </div>

      <div className="mx-auto flex min-h-[calc(100svh-92px-150px)] max-h-[760px] max-w-7xl flex-col justify-end px-8 pb-12 pt-28 md:min-h-[640px] md:max-h-none md:justify-center md:px-14 md:py-24 lg:min-h-[720px] lg:px-20">
        <p className="label inline-flex items-center gap-2 text-ej-bone">
          <span className="h-px w-6 bg-ej-red" aria-hidden="true" />
          Drop 01 · Alerts open
        </p>
        <h1
          id="hero-title"
          className="mt-4 font-display text-[64px] leading-[0.88] text-ej-bone sm:text-[84px] lg:text-[124px]"
        >
          Embrace the jester.
        </h1>
        <p className="mt-5 max-w-[30ch] text-[17px] leading-snug text-ej-bone/90 lg:max-w-[34ch] lg:text-xl">
          Streetwear for men who measured their canthal tilt and decided to laugh.
        </p>
        <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-3">
          <Link
            to="/#deck"
            onClick={() => trackConversionEvent("hero_cta_click")}
            className="label inline-flex h-14 items-center gap-3 bg-ej-red px-7 text-[13px] text-white transition-colors hover:bg-ej-red-hover"
          >
            Shop the deck
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <Link
            to="/#drop-01"
            className="inline-flex min-h-11 items-center text-[15px] font-semibold text-ej-bone underline decoration-ej-bone/40 underline-offset-4 hover:decoration-ej-bone"
          >
            Get Drop 01 alerts
          </Link>
        </div>
      </div>
    </section>
  );
};

export default Hero;
