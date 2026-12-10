import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";

/**
 * The one place the logo lives. Every header, footer, menu and empty state uses this.
 *
 * To switch the brand to another direction from the board, change LOGO_DIRECTION to "A" or "C".
 * The art is in public/brand/<direction>-<variant>.svg (single-path, one colour). It is painted
 * with currentColor through a CSS mask, so it takes the text colour of wherever it sits.
 *
 * Note: the hero card's face (src/components/hero) is direction D's playing card. It stays as it is
 * if the logo changes, because it is the product idea as much as the logo.
 */
export type LogoDirection = "A" | "C" | "D";
export type LogoVariant = "mark" | "lockup" | "wordmark" | "face" | "face-over";

export const LOGO_DIRECTION: LogoDirection = "D";

type Art = { file: string; ratio: number };

/** width / height of each file's viewBox. */
const ART: Record<LogoDirection, Partial<Record<LogoVariant, Art>>> = {
  D: {
    mark: { file: "D-mark", ratio: 0.6835 },
    lockup: { file: "D-lockup", ratio: 2.0128 },
    wordmark: { file: "D-wordmark", ratio: 1.5712 },
    face: { file: "D-face", ratio: 0.6352 },
    "face-over": { file: "D-face-over", ratio: 0.6352 },
  },
  A: {
    mark: { file: "A-mark", ratio: 0.7222 },
    lockup: { file: "A-wordmark", ratio: 5.6926 },
    wordmark: { file: "A-wordmark", ratio: 5.6926 },
    face: { file: "A-face", ratio: 0.6196 },
    "face-over": { file: "A-face", ratio: 0.6196 },
  },
  C: {
    mark: { file: "C-mark", ratio: 1.0986 },
    lockup: { file: "C-lockup", ratio: 3.0272 },
    wordmark: { file: "C-wordmark", ratio: 14.4166 },
    face: { file: "C-mark", ratio: 1.0986 },
    "face-over": { file: "C-mark", ratio: 1.0986 },
  },
};

type LogoProps = {
  variant?: LogoVariant;
  /** Height in px; width follows the art. Or size it with className. */
  height?: number;
  className?: string;
  /** Accessible name. Pass "" when the logo sits next to visible brand text. */
  label?: string;
  direction?: LogoDirection;
  style?: CSSProperties;
};

const Logo = ({ variant = "face", height, className, label = "Embrace Jester", direction = LOGO_DIRECTION, style }: LogoProps) => {
  const art = ART[direction][variant] ?? ART[direction].mark!;
  const url = `url(/brand/${art.file}.svg)`;
  const decorative = label === "";
  return (
    <span
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : label}
      aria-hidden={decorative ? true : undefined}
      className={cn("inline-block shrink-0 bg-current align-middle", className)}
      style={{
        height,
        aspectRatio: String(art.ratio),
        WebkitMaskImage: url,
        maskImage: url,
        WebkitMaskRepeat: "no-repeat",
        maskRepeat: "no-repeat",
        WebkitMaskPosition: "center",
        maskPosition: "center",
        WebkitMaskSize: "contain",
        maskSize: "contain",
        ...style,
      }}
    />
  );
};

export default Logo;
