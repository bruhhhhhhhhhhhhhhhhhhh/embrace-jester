import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import NotificationBar from "@/components/NotificationBar";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { useCartState } from "@/components/cart/cart";
import { apiUrl } from "@/lib/api";
import { saveOrder } from "@/lib/order";

/** Sends the cart to /api/checkout and moves the buyer to Stripe's hosted payment page. */
const CheckoutRedirect = () => {
  const { items } = useCartState();
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);

  useEffect(() => {
    if (started.current || !items.length) return;
    started.current = true;
    const lines = items.map((item) => ({
      productId: item.printify?.productId ?? item.id,
      variantId: item.printify?.variantId,
      quantity: item.quantity,
    }));
    if (lines.some((l) => !l.variantId)) {
      setError("Pick a size and colour for every item in your cart.");
      return;
    }
    (async () => {
      try {
        const response = await fetch(apiUrl("/api/checkout"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ items: lines }),
        });
        const data = (await response.json()) as { url?: string; id?: string; error?: string };
        if (!response.ok || !data.url) throw new Error(data.error ?? "Checkout is unavailable right now");
        const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
        saveOrder({
          id: data.id ?? `EJ-${Date.now()}`,
          createdAt: new Date().toISOString(),
          items,
          subtotal,
          shippingCost: subtotal >= 100 ? 0 : 8,
          tax: 0,
          total: subtotal + (subtotal >= 100 ? 0 : 8),
          paymentMethod: "stripe",
          shippingMethod: "standard",
          contact: { firstName: "", lastName: "", email: "" },
          shipping: { address: "", city: "", region: "", postal: "", country: "" },
          stripe: { sessionId: data.id, status: "pending" },
        });
        window.location.assign(data.url);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Checkout is unavailable right now");
      }
    })();
  }, [items]);

  return (
    <div className="min-h-screen">
      <NotificationBar />
      <Header />
      <main id="main" className="mx-auto flex max-w-xl flex-col items-center px-5 py-20 text-center">
        <div aria-hidden="true" className="ej-back mb-8 aspect-[5/7] w-24 rounded-[10px] shadow-card motion-safe:animate-[ej-deal-in_.9s_var(--ease-deal)_both]" />
        {!items.length ? (
          <>
            <h1 className="font-display text-[40px] leading-tight text-ej-bone">No cards to play.</h1>
            <Link to="/shop" className="ej-btn ej-btn-bone mt-8">
              See the deck
            </Link>
          </>
        ) : error ? (
          <>
            <h1 className="font-display text-[40px] leading-tight text-ej-bone">Checkout stopped.</h1>
            <p className="mt-3 text-[16px] text-ej-mute">{error}</p>
            <Link to="/bag" className="ej-btn ej-btn-bone mt-8">
              Back to your hand
            </Link>
          </>
        ) : (
          <>
            <h1 className="font-display text-[40px] leading-tight text-ej-bone">Playing your hand…</h1>
            <p className="mt-3 text-[16px] text-ej-mute">Taking you to secure payment on Stripe. Your shipping address is asked there.</p>
          </>
        )}
      </main>
      <Footer />
    </div>
  );
};

export default CheckoutRedirect;
