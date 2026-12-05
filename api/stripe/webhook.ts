// POST /api/stripe/webhook  Stripe -> paid checkout -> Printify order.
// Orders wait in Printify for a manual "send to production" unless PRINTIFY_AUTO_SEND=true.
import type Stripe from "stripe";
import { decodeLines, env, json, stripe } from "../_shared.js";

const printify = async (path: string, init: RequestInit) => {
  const response = await fetch(`https://api.printify.com/v1/shops/${env("PRINTIFY_SHOP_ID")}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${env("PRINTIFY_TOKEN")}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`Printify ${response.status}: ${text.slice(0, 300)}`);
  return text ? JSON.parse(text) : {};
};

const addressFrom = (session: Stripe.Checkout.Session) => {
  const details = session.collected_information?.shipping_details ?? (session as unknown as { shipping_details?: Stripe.Checkout.Session.CollectedInformation.ShippingDetails }).shipping_details;
  const address = details?.address;
  const [firstName, ...rest] = (details?.name ?? session.customer_details?.name ?? "Customer").split(" ");
  return {
    first_name: firstName,
    last_name: rest.join(" ") || "-",
    email: session.customer_details?.email ?? "",
    phone: session.customer_details?.phone ?? "",
    country: address?.country ?? "",
    region: address?.state ?? "",
    address1: address?.line1 ?? "",
    address2: address?.line2 ?? "",
    city: address?.city ?? "",
    zip: address?.postal_code ?? "",
  };
};

export async function POST(request: Request) {
  const raw = await request.text();
  let event: Stripe.Event;
  try {
    event = stripe().webhooks.constructEvent(raw, request.headers.get("stripe-signature") ?? "", env("STRIPE_WEBHOOK_SECRET"));
  } catch (error) {
    return json({ error: "Bad signature" }, 400);
  }

  if (event.type !== "checkout.session.completed" && event.type !== "checkout.session.async_payment_succeeded") {
    return json({ ignored: event.type });
  }
  const session = event.data.object as Stripe.Checkout.Session;
  if (session.payment_status !== "paid") return json({ waiting: session.payment_status });

  const lines = decodeLines(session.metadata?.lines ?? "");
  if (!lines.length) return json({ error: "No lines on session" }, 422);

  try {
    const order = await printify("/orders.json", {
      method: "POST",
      body: JSON.stringify({
        external_id: session.id,
        line_items: lines.map((l) => ({ product_id: l.productId, variant_id: l.variantId, quantity: l.quantity })),
        shipping_method: 1,
        send_shipping_notification: true,
        address_to: addressFrom(session),
      }),
    });
    if (process.env.PRINTIFY_AUTO_SEND === "true" && order?.id) {
      await printify(`/orders/${order.id}/send_to_production.json`, { method: "POST", body: "{}" });
    }
    await stripe().paymentIntents.update(String(session.payment_intent), { metadata: { printify_order_id: String(order?.id ?? "") } }).catch(() => undefined);
    return json({ printifyOrderId: order?.id ?? null });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    // A duplicate external_id means Stripe retried an order we already placed.
    if (/external.?id|already/i.test(message)) return json({ duplicate: true });
    console.error("printify order failed", message);
    return json({ error: "Printify order failed" }, 500); // Stripe retries for up to 3 days
  }
}
