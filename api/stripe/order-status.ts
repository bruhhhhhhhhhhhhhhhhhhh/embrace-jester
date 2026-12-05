// GET /api/stripe/order-status?session_id=cs_...  -> { status, printifyOrderId }
import { json, stripe } from "../_shared.js";

export async function GET(request: Request) {
  const id = new URL(request.url).searchParams.get("session_id") ?? "";
  if (!/^cs_[A-Za-z0-9_]+$/.test(id)) return json({ status: "unknown" }, 400);
  try {
    const session = await stripe().checkout.sessions.retrieve(id, { expand: ["payment_intent"] });
    const intent = session.payment_intent as { metadata?: Record<string, string> } | null;
    return json({
      status: session.payment_status === "paid" ? "paid" : "pending",
      paymentStatus: session.payment_status,
      sessionId: session.id,
      printifyOrderId: intent?.metadata?.printify_order_id || null,
    });
  } catch {
    return json({ status: "unknown" }, 404);
  }
}
