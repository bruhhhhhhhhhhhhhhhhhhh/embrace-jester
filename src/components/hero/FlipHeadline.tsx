import { cn } from "@/lib/utils";

type FlipHeadlineProps = {
  text: string;
  className?: string;
  /** Turns the letter flip off (reduced motion): the words just cut. */
  still?: boolean;
};

/** Kerning fixes the browser loses once letters are split into spans. */
const nudge = (prev: string | undefined, char: string) => {
  if (prev === "W") return "-0.11em";
  if (char === "'" || char === "’") return "-0.05em";
  if (prev === "'" || prev === "’") return "-0.03em";
  return undefined;
};

/** The headline that flips letter by letter with the card. Screen readers get the plain words. */
const FlipHeadline = ({ text, className, still = false }: FlipHeadlineProps) => {
  let index = 0;
  return (
    <span className={cn("relative block whitespace-nowrap [perspective:600px]", className)}>
      <span className="sr-only">{text}</span>
      <span key={text} aria-hidden="true" className="block">
        {text.split(" ").map((word, w) => (
          <span key={`${word}-${w}`} className="inline-block whitespace-nowrap">
            {[...word].map((char, i, chars) => {
              const delay = index++ * 34;
              return (
                <span
                  key={i}
                  className={cn("inline-block", !still && "ej-letter")}
                  style={{ marginLeft: nudge(chars[i - 1], char), animationDelay: still ? undefined : `${delay}ms` }}
                >
                  {char}
                </span>
              );
            })}
            {w < text.split(" ").length - 1 ? <span className="inline-block w-[0.24em]" /> : null}
          </span>
        ))}
      </span>
    </span>
  );
};

export default FlipHeadline;
