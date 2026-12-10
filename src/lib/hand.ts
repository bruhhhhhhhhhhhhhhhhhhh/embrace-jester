import type { Product } from "@/data/products";
import type { CartItem } from "@/components/cart/cart";
import { enabledVariants, findVariant } from "@/lib/shop";
import { cardImages, sortGallery } from "@/lib/images";

/** Only the real catalogue: the static fallback list in src/data has placeholder prices. */
export const liveOnly = (products: Product[]) =>
  products.filter((product) => product.source === "printify" && product.status !== "draft");

/** The colour in the product's main photo, so the first image matches what gets added. */
export const defaultColour = (product: Product) => {
  const fromImage = Object.entries(product.colorImageMap ?? {}).find(([, images]) => images.includes(product.image))?.[0];
  return fromImage ?? product.colors?.[0]?.name ?? "";
};

/** Sizes on sale for a colour, in the product's own order. */
export const sizesFor = (product: Product, colour?: string) => {
  const variants = enabledVariants(product);
  return (product.sizes ?? []).map((size) => ({
    size,
    enabled: !variants.length || variants.some((variant) => variant.size === size && (!colour || variant.color === colour)),
  }));
};

export type LineResult = {
  ok: boolean;
  item?: Omit<CartItem, "quantity" | "variantKey"> & { quantity: number };
  reason?: "size" | "combination" | "sold-out";
};

/** One cart line for a product, colour and size, with the exact Printify variant id the checkout needs. */
export const buildLine = (product: Product, colour: string, size: string, image?: string): LineResult => {
  const variants = enabledVariants(product);
  if (product.source === "printify" && !variants.length) return { ok: false, reason: "sold-out" };
  if (product.sizes?.length && !size) return { ok: false, reason: "size" };
  const variant = findVariant(product, colour || undefined, size || undefined);
  if (variants.length && !variant) return { ok: false, reason: "combination" };
  const price = variant?.price ? variant.price / 100 : product.price;
  return {
    ok: true,
    item: {
      id: product.id,
      name: product.name,
      price,
      image:
        image ??
        (colour && product.colorImageMap?.[colour]?.length ? sortGallery(product.colorImageMap[colour])[0] : undefined) ??
        cardImages(product).front ??
        product.image,
      size: size || undefined,
      color: colour || undefined,
      quantity: 1,
      printify: product.printify
        ? {
            productId: product.id,
            variantId: variant?.id,
            blueprintId: product.printify.blueprintId,
            printProviderId: product.printify.printProviderId,
          }
        : undefined,
    },
  };
};

/* A tiny event bus: "a card went into your hand". The hand toast listens. */
export type Dealt = { name: string; detail?: string; image: string; from?: DOMRect };
type Listener = (dealt: Dealt) => void;
const listeners = new Set<Listener>();
export const onDealt = (listener: Listener) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
export const emitDealt = (dealt: Dealt) => listeners.forEach((listener) => listener(dealt));
