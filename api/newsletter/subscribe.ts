// POST /api/newsletter/subscribe  { email, source } -> { ok: true }
// Drop-alert signups on Vercel. Adds the address to a Resend audience.
// Needs RESEND_API_KEY and RESEND_AUDIENCE_ID in the Vercel project; without them it answers 503
// and the site shows a "try again" message instead of pretending it worked.

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: Request) {
  let email = "";
  try {
    const body = (await request.json()) as { email?: unknown };
    email = String(body.email ?? "").trim().toLowerCase();
  } catch {
    return json({ error: "Bad request" }, 400);
  }
  if (!EMAIL_PATTERN.test(email) || email.length > 254) {
    return json({ error: "Valid email is required" }, 400);
  }

  const apiKey = process.env.RESEND_API_KEY;
  const audienceId = process.env.RESEND_AUDIENCE_ID;
  if (!apiKey || !audienceId) {
    return json({ error: "Drop alerts are not switched on yet" }, 503);
  }

  try {
    const response = await fetch(`https://api.resend.com/audiences/${audienceId}/contacts`, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ email, unsubscribed: false }),
    });
    // A 409 means the address is already in the audience: still a yes.
    if (!response.ok && response.status !== 409) {
      console.error("resend contact create failed", response.status);
      return json({ error: "Could not save that email" }, 502);
    }
    return json({ ok: true });
  } catch (error) {
    console.error("resend contact create failed", error);
    return json({ error: "Could not save that email" }, 502);
  }
}
