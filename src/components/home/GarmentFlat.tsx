import { useId } from "react";

export type FlatKind = "tee" | "hoodie" | "hoodie-back";

type Placement = { x: number; y: number; w: number };

type GarmentFlatProps = {
  kind: FlatKind;
  /** Garment colour. */
  fill: string;
  /** Print file (900x1080 print area, transparent). */
  print: { src: string; srcSet?: string };
  /** Where the print area sits, in the 300x340 flat. Height follows the 5:6 print ratio. */
  placement?: Placement;
  className?: string;
};

const TEE =
  "M95 22 C112 36 188 36 205 22 L262 46 L292 108 L246 128 L234 100 L236 324 L64 324 L66 100 L54 128 L8 108 L38 46 Z";
const HOODIE =
  "M98 46 C104 8 196 8 202 46 L240 60 C264 70 282 110 290 268 L258 272 L240 138 L236 302 L236 324 L64 324 L64 302 L60 138 L42 272 L10 268 C18 110 36 70 60 60 Z";

const DEFAULT_PLACEMENT: Record<FlatKind, Placement> = {
  tee: { x: 90, y: 58, w: 120 },
  hoodie: { x: 100, y: 72, w: 100 },
  "hoodie-back": { x: 84, y: 60, w: 132 },
};

/**
 * A technical flat: the drawing a factory gets. Honest stand-in for product photos
 * until the Drop 01 samples are shot.
 */
const GarmentFlat = ({ kind, fill, print, placement, className }: GarmentFlatProps) => {
  const uid = useId().replace(/:/g, "");
  const shape = kind === "tee" ? TEE : HOODIE;
  const light = fill.toLowerCase() === "#efe9df";
  const stroke = light ? "#8a857d" : "#4a4641";
  const stitch = light ? "#b9b2a6" : "#3a3734";
  const p = placement ?? DEFAULT_PLACEMENT[kind];

  return (
    <svg viewBox="0 0 300 340" className={className} aria-hidden="true" focusable="false">
      <defs>
        <clipPath id={`clip-${uid}`}>
          <path d={shape} />
        </clipPath>
        <linearGradient id={`shade-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity={light ? 0.18 : 0.07} />
          <stop offset="0.55" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity={light ? 0.16 : 0.3} />
        </linearGradient>
      </defs>
      <path d={shape} fill={fill} />
      <g clipPath={`url(#clip-${uid})`}>
        <image
          href={print.src}
          x={p.x}
          y={p.y}
          width={p.w}
          height={p.w * 1.2}
          preserveAspectRatio="xMidYMid meet"
        />
        <rect width="300" height="340" fill={`url(#shade-${uid})`} />
      </g>
      <path d={shape} fill="none" stroke={stroke} strokeWidth="1.4" strokeLinejoin="round" />
      {kind === "tee" ? (
        <g fill="none" stroke={stitch} strokeWidth="1" strokeDasharray="3 3">
          <path d="M101 25 C118 44 182 44 199 25" />
          <path d="M66 314 L234 314" />
          <path d="M14 98 L58 118" />
          <path d="M286 98 L242 118" />
        </g>
      ) : (
        <g fill="none" stroke={stitch} strokeWidth="1">
          {kind === "hoodie" ? (
            <>
              <path d="M112 50 C118 22 182 22 188 50 C170 62 130 62 112 50 Z" fill="#000" fillOpacity="0.35" stroke={stroke} />
              <path d="M134 60 L131 100 M166 60 L169 100" stroke={stroke} strokeWidth="1.6" />
              <path d="M98 216 L202 216 L216 282 L84 282 Z" />
            </>
          ) : (
            <path d="M150 12 L150 52" strokeDasharray="3 3" />
          )}
          <path d="M64 302 L236 302" strokeDasharray="3 3" />
          <path d="M12 254 L44 258 M288 254 L256 258" strokeDasharray="3 3" />
        </g>
      )}
    </svg>
  );
};

export default GarmentFlat;
