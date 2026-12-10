import { useState } from "react";
import { Pause, Play } from "lucide-react";
import JesterMark from "@/components/brand/JesterMark";

const LINES = [
  "Mog responsibly",
  "The scale stops at 8",
  "Stat check passed",
  "Ascend ironically",
  "Jestermaxxing",
  "Laugh first",
];

/** Decorative marquee. Has a pause button (WCAG 2.2.2) and stops for reduced motion. */
const Ticker = () => {
  const [paused, setPaused] = useState(false);
  const run = [...LINES, ...LINES];

  return (
    <div className="relative flex items-center border-y border-ej-line bg-ej-black">
      <div className="min-w-0 flex-1 overflow-hidden py-3 pr-12 motion-reduce:pr-0" aria-hidden="true">
        <div
          className="flex w-max animate-marquee motion-reduce:animate-none"
          style={{ animationPlayState: paused ? "paused" : "running" }}
        >
          {run.map((line, index) => (
            <span key={index} className="flex items-center whitespace-nowrap font-display text-[26px] leading-none text-ej-bone lg:text-[34px]">
              <span className="px-5">{line}</span>
              <JesterMark className="h-4 w-4" ink="#c8102e" bell="#efe9df" ground="#0b0b0b" />
            </span>
          ))}
        </div>
      </div>
      <button
        type="button"
        onClick={() => setPaused((value) => !value)}
        aria-label={paused ? "Play scrolling text" : "Pause scrolling text"}
        className="absolute right-0 top-0 flex h-full w-12 items-center justify-center border-l border-ej-line bg-ej-black text-ej-mute transition-colors hover:text-ej-bone motion-reduce:hidden"
      >
        {paused ? <Play className="h-4 w-4" aria-hidden="true" /> : <Pause className="h-4 w-4" aria-hidden="true" />}
      </button>
    </div>
  );
};

export default Ticker;
