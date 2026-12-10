import type { Product } from "@/data/products";

/**
 * Printify mockups accept a size (`s=200|400|1200`) and a format (`.webp`).
 * A 400px webp is about 5 KB where the old transparent PNG was over 1 MB.
 */
const PRINTIFY_MOCKUP = "images-api.printify.com/mockup/";

export const isPrintifyMockup = (url?: string) => Boolean(url && url.includes(PRINTIFY_MOCKUP));

export const printifyImage = (url: string, size: 200 | 400 | 1200) => {
  if (!isPrintifyMockup(url)) return url;
  try {
    const parsed = new URL(url);
    parsed.pathname = parsed.pathname.replace(/\.(jpe?g|png|webp)$/i, ".webp");
    parsed.searchParams.set("s", String(size));
    return parsed.toString();
  } catch {
    return url;
  }
};

/** srcset for a product image; plain URL when it is not a Printify mockup. */
export const productSrcSet = (url: string) =>
  isPrintifyMockup(url)
    ? `${printifyImage(url, 400)} 400w, ${printifyImage(url, 1200)} 1200w`
    : undefined;

export const cameraLabel = (url: string) => {
  const match = url.match(/camera_label=([^&]+)/);
  return match ? decodeURIComponent(match[1]) : "";
};

/** Order the gallery like a shop would: flat front, worn front, back, then the rest. Size charts go last. */
const CAMERA_ORDER = [
  "front",
  "person-1-front",
  "back",
  "person-1-back",
  "person-2-front",
  "person-1-closeup",
  "folded",
  "person-2",
  "person-3-front",
  "person-4-front",
];

export const sortGallery = (images: string[]) => {
  const rank = (url: string) => {
    const label = cameraLabel(url);
    if (label === "size-chart") return 999;
    const index = CAMERA_ORDER.indexOf(label);
    return index === -1 ? 100 : index;
  };
  return [...images].sort((a, b) => rank(a) - rank(b));
};

export const pickImage = (images: string[] | undefined, labels: string[]) => {
  if (!images?.length) return undefined;
  for (const label of labels) {
    const hit = images.find((url) => cameraLabel(url) === label);
    if (hit) return hit;
  }
  return undefined;
};

/** Front image for cards: the default colour's flat front, then anything. */
export const cardImages = (product: Product) => {
  const pool = [product.image, ...(product.gallery ?? [])].filter(Boolean);
  const defaultVariantPrefix = product.image?.split("?")[0]?.split("/").slice(0, -2).join("/");
  const sameColour = defaultVariantPrefix
    ? pool.filter((url) => url.startsWith(defaultVariantPrefix))
    : pool;
  const front = pickImage(sameColour, ["front"]) ?? product.image;
  const alt =
    pickImage(sameColour, ["person-1-front", "person-2-front", "person-3-front", "back"]) ??
    pickImage(pool, ["person-1-front", "back"]);
  return { front, alt: alt && alt !== front ? alt : undefined };
};

export const sizeChartImage = (product: Product) =>
  pickImage(product.gallery, ["size-chart"]);
