// Shared helpers for the live checkout (Vercel Functions). Prices always come from inventory.json, never the browser.
import Stripe from "stripe";
import inventory from "../inventory.json" with { type: "json" };

type InvVariant = { id: number; price: number; is_enabled?: boolean; is_available?: boolean; options?: number[] };
type InvOption = { name: string; values: Array<{ id: number; title: string }> };
type InvProduct = { id: string; title: string; variants?: InvVariant[]; options?: InvOption[]; images?: Array<{ src: string; variant_ids?: number[]; is_default?: boolean }> };

const products = (inventory as { products: InvProduct[] }).products;

export const FREE_SHIPPING_FROM_CENTS = 10000;
export const STANDARD_SHIPPING_CENTS = 800;
export const MAX_LINES = 20;
export const MAX_QTY = 10;

export const env = (name: string) => {
  const value = process.env[name];
  if (!value) throw new Error(`Missing ${name}`);
  return value;
};

export const stripe = () => new Stripe(env("STRIPE_SECRET_KEY"));

export type CheckoutLine = { productId: string; variantId: number; quantity: number };

export type PricedLine = CheckoutLine & { name: string; unitCents: number; image?: string };

/** Looks every line up in the catalogue; throws on anything unknown, disabled or out of range. */
export const priceLines = (lines: unknown): PricedLine[] => {
  if (!Array.isArray(lines) || !lines.length) throw new Error("Cart is empty");
  if (lines.length > MAX_LINES) throw new Error("Too many items");
  return lines.map((raw) => {
    const line = raw as Partial<CheckoutLine>;
    const product = products.find((p) => p.id === line.productId);
    const variant = product?.variants?.find((v) => v.id === Number(line.variantId));
    const quantity = Math.floor(Number(line.quantity));
    if (!product || !variant || variant.is_enabled === false || variant.is_available === false) {
      throw new Error("An item in your cart is no longer available");
    }
    if (!(quantity >= 1 && quantity <= MAX_QTY)) throw new Error("Bad quantity");
    const optionTitles = (variant.options ?? [])
      .map((id) => product.options?.flatMap((o) => o.values).find((v) => v.id === id)?.title)
      .filter(Boolean);
    const image =
      product.images?.find((img) => img.variant_ids?.includes(variant.id) && img.is_default)?.src ??
      product.images?.find((img) => img.variant_ids?.includes(variant.id))?.src;
    return {
      productId: product.id,
      variantId: variant.id,
      quantity,
      unitCents: variant.price,
      name: optionTitles.length ? `${product.title} (${optionTitles.join(" / ")})` : product.title,
      image,
    };
  });
};

/** Compact form that fits Stripe's 500-character metadata limit: "productId:variantId:qty,..." */
export const encodeLines = (lines: CheckoutLine[]) =>
  lines.map((l) => `${l.productId}:${l.variantId}:${l.quantity}`).join(",");

export const decodeLines = (value: string): CheckoutLine[] =>
  value
    .split(",")
    .filter(Boolean)
    .map((part) => {
      const [productId, variantId, quantity] = part.split(":");
      return { productId, variantId: Number(variantId), quantity: Number(quantity) };
    });

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

export const siteUrl = (request: Request) => process.env.SITE_URL ?? new URL(request.url).origin;
