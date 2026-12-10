import { Link } from "react-router-dom";
import { CreditCard, RefreshCcw, Ruler, Truck } from "lucide-react";
import Faq from "@/components/home/Faq";
import { legal } from "@/config/legal";

const RULES = [
  {
    icon: Truck,
    title: "$8 shipping. Free over $100.",
    body: "US and Canada. Shipping is shown before you pay, never added at the end.",
  },
  {
    icon: RefreshCcw,
    title: `Misprints replaced free for ${legal.returnPolicy.defectReportWindowDays} days.`,
    body: "Damaged, misprinted or the wrong item: we replace, reprint or refund. No need to send it back.",
  },
  {
    icon: Ruler,
    title: "No size swaps.",
    body: "Each one is printed for you, so we can't take back the wrong size. Every product has its size chart.",
  },
  {
    icon: CreditCard,
    title: "Apple Pay, Google Pay, Link.",
    body: "Checkout runs on Stripe. We never see your card number.",
  },
];

/** Shipping, returns and the questions that stop a checkout, in plain words. */
const HouseRules = () => (
  <section id="house-rules" aria-labelledby="rules-title" className="scroll-mt-16 py-16 lg:py-28">
    <div className="mx-auto grid max-w-7xl gap-12 px-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-20 lg:px-8">
      <div>
        <h2 id="rules-title" className="font-display text-[40px] leading-none text-ej-bone lg:text-[72px]">
          House rules.
        </h2>
        <p className="mt-4 max-w-[40ch] text-[16px] leading-relaxed text-ej-mute">
          The fine print, in large print. Full details on the{" "}
          <Link to="/shipping" className="text-ej-bone underline underline-offset-4">shipping</Link> and{" "}
          <Link to="/returns" className="text-ej-bone underline underline-offset-4">returns</Link> pages.
        </p>
        <ul className="mt-8 grid gap-3">
          {RULES.map(({ icon: Icon, title, body }) => (
            <li key={title} className="flex gap-4 rounded-2xl border border-white/[0.07] bg-ej-felt/70 p-4">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-ej-bone/[0.06]">
                <Icon className="h-[18px] w-[18px] text-ej-bone" aria-hidden="true" />
              </span>
              <div>
                <h3 className="text-[16px] font-bold text-ej-bone">{title}</h3>
                <p className="mt-0.5 text-[14px] leading-relaxed text-ej-mute">{body}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
      <div>
        <h3 className="text-[15px] font-semibold text-ej-mute">Before you ask</h3>
        <div className="mt-3">
          <Faq />
        </div>
        <p className="mt-6 text-[15px] text-ej-mute">
          Anything else?{" "}
          <Link to="/contact" className="text-ej-bone underline underline-offset-4">
            Write to us
          </Link>
          .
        </p>
      </div>
    </div>
  </section>
);

export default HouseRules;
