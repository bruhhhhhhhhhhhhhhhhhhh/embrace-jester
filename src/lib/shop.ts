import type { Product } from "@/data/products";
import { legal } from "@/config/legal";

/** Same numbers the checkout function uses (api/_shared.ts). */
export const FREE_SHIPPING_FROM = 100;
export const STANDARD_SHIPPING = 8;

export const shippingFor = (subtotal: number) =>
  subtotal <= 0 || subtotal >= FREE_SHIPPING_FROM ? 0 : STANDARD_SHIPPING;

export const SHIPPING_LINE = "Free US shipping over $100";
const transit = legal.shippingPolicy.standardTransitBusinessDays.replace(/ after fulfillment$/, "");
export const PRODUCTION_LINE = `Made to order: production starts within ${legal.shippingPolicy.processingWindowBusinessDays}, then delivery takes ${transit}.`;
export const RETURNS_LINE = `Misprint or damage? Replaced free if reported within ${legal.returnPolicy.defectReportWindowDays} days. No size swaps (it's printed for you), so check the size guide.`;
export const EXPRESS_LINE = "Apple Pay, Google Pay and Link at checkout, secured by Stripe.";

type Variant = NonNullable<NonNullable<Product["printify"]>["variants"]>[number];

export const enabledVariants = (product: Product): Variant[] =>
  product.printify?.variants?.filter((variant) => variant.isEnabled ?? true) ?? [];

/** Variant prices come in cents from Printify. Returns dollars. */
export const priceRange = (product: Product) => {
  const prices = enabledVariants(product)
    .map((variant) => variant.price ?? 0)
    .filter((price) => price > 0)
    .map((price) => price / 100);
  if (!prices.length) return { min: product.price, max: product.price };
  return { min: Math.min(...prices), max: Math.max(...prices) };
};

export const findVariant = (product: Product, color?: string, size?: string) =>
  enabledVariants(product).find(
    (variant) => (!color || variant.color === color) && (!size || variant.size === size)
  );

export const variantPrice = (product: Product, color?: string, size?: string) => {
  const variant = findVariant(product, color, size);
  return variant?.price ? variant.price / 100 : product.price;
};

export const isSoldOut = (product: Product) =>
  product.source === "printify" ? enabledVariants(product).length === 0 : product.stock <= 0;

export const sizeSpan = (sizes?: string[]) => {
  if (!sizes?.length) return "";
  if (sizes.length === 1) return sizes[0] === "OS" ? "One size" : sizes[0];
  return `${sizes[0]}–${sizes[sizes.length - 1]}`;
};

/** Printify descriptions end in ".: fact" lines. Split them into a lead and bullet facts. */
export const splitDescription = (text?: string) => {
  if (!text) return { lead: "", facts: [] as string[] };
  const [lead, ...rest] = text.split(/\s*\.:\s*/);
  return { lead: lead.trim(), facts: rest.map((fact) => fact.trim()).filter(Boolean) };
};

export const CARD_RANKS = ["A", "K", "Q", "J", "10", "9", "8", "7"];
