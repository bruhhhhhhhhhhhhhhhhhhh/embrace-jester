// POST /api/checkout  { items: [{ productId, variantId, quantity }] } -> { url } of a Stripe hosted checkout page.
import {
  FREE_SHIPPING_FROM_CENTS,
  STANDARD_SHIPPING_CENTS,
  encodeLines,
  json,
  priceLines,
  siteUrl,
  stripe,
} from "./_shared.js";

export async function POST(request: Request) {
  let lines;
  try {
    const body = (await request.json()) as { items?: unknown };
    lines = priceLines(body.items);
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Bad request" }, 400);
  }

  const subtotal = lines.reduce((sum, l) => sum + l.unitCents * l.quantity, 0);
  const shipping = subtotal >= FREE_SHIPPING_FROM_CENTS ? 0 : STANDARD_SHIPPING_CENTS;
  const base = siteUrl(request);

  try {
    const session = await stripe().checkout.sessions.create({
      mode: "payment",
      line_items: lines.map((l) => ({
        quantity: l.quantity,
        price_data: {
          currency: "usd",
          unit_amount: l.unitCents,
          product_data: { name: l.name, ...(l.image ? { images: [l.image] } : {}) },
        },
      })),
      shipping_address_collection: { allowed_countries: ["US", "CA"] },
      phone_number_collection: { enabled: true },
      shipping_options: [
        {
          shipping_rate_data: {
            type: "fixed_amount",
            display_name: shipping ? "Standard shipping" : "Free shipping",
            fixed_amount: { amount: shipping, currency: "usd" },
          },
        },
      ],
      metadata: { lines: encodeLines(lines) },
      success_url: `${base}/confirmation?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${base}/cart`,
    });
    return json({ url: session.url, id: session.id });
  } catch (error) {
    console.error("checkout session failed", error);
    return json({ error: "Checkout is unavailable right now" }, 502);
  }
}
