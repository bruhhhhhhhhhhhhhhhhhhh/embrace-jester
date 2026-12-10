import type { FlatKind } from "@/components/home/GarmentFlat";

export type DropPiece = {
  slug: string;
  name: string;
  garment: string;
  kind: FlatKind;
  fill: string;
  line: string;
  placement?: { x: number; y: number; w: number };
};

/** Drop 01: The Court. Print files live in design/drop01/out (4500x5400); web copies in public/drop01. */
export const DROP_01: DropPiece[] = [
  {
    slug: "court-card",
    name: "Court Card",
    garment: "Hoodie · back print",
    kind: "hoodie-back",
    fill: "#0b0b0b",
    line: "The whole deck on your back. Face card energy, face card optional.",
  },
  {
    slug: "jestermaxxing",
    name: "Jestermaxxing",
    garment: "Tee",
    kind: "tee",
    fill: "#0b0b0b",
    line: "The new meta. Est. 2026, peer-reviewed by nobody.",
  },
  {
    slug: "mog-responsibly",
    name: "Mog Responsibly",
    garment: "Tee",
    kind: "tee",
    fill: "#efe9df",
    line: "Frame checks are not a weapon. Please mog with care.",
  },
  {
    slug: "stat-check",
    name: "Stat Check",
    garment: "Hoodie",
    kind: "hoodie",
    fill: "#1b1a19",
    line: "Canthal tilt, jawline, frame, aura. Passed. Allegedly.",
  },
  {
    slug: "psl-theory",
    name: "PSL Theory",
    garment: "Tee",
    kind: "tee",
    fill: "#efe9df",
    line: "The scale stops at 8. The jester is off the chart.",
  },
  {
    slug: "the-fool",
    name: "The Fool",
    garment: "Tee · left chest",
    kind: "tee",
    fill: "#0b0b0b",
    line: "One small mark. For people who get it, and nobody else.",
    placement: { x: 162, y: 58, w: 40 },
  },
];

export const dropPrint = (slug: string) => `/drop01/${slug}-360.webp`;
