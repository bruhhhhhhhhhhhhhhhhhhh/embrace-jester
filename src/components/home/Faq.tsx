import { Link } from "react-router-dom";
import { Plus } from "lucide-react";
import { legal } from "@/config/legal";

export const QUESTIONS = [
  {
    q: "How does it fit?",
    a: (
      <>
        Relaxed, heavyweight blanks. Every product page has the size chart. Between sizes? Size up.{" "}
        <Link to="/size-guide" className="text-ej-bone underline underline-offset-2">
          Size guide
        </Link>
        .
      </>
    ),
  },
  {
    q: "When will it arrive?",
    a: `Production starts within ${legal.shippingPolicy.processingWindowBusinessDays}. Standard shipping then takes ${legal.shippingPolicy.standardTransitBusinessDays}. These are estimates; the carriers never signed anything.`,
  },
  {
    q: "Can I return it?",
    a: `Misprinted, damaged or wrong item? Tell us within ${legal.returnPolicy.defectReportWindowDays} days of delivery and we replace, reprint or refund. No need to send it back. We can't take back wrong-size or change-of-mind orders, because it was printed for you.`,
  },
  {
    q: "Where do you ship, and what does it cost?",
    a: "The US and Canada. Standard shipping is $8, and free on orders over $100.",
  },
  {
    q: "How do I pay?",
    a: "Checkout runs on Stripe: cards, Apple Pay, Google Pay and Link, depending on your device. We never see your card number.",
  },
];

/** The five questions that stop a checkout, answered before they're asked. */
const Faq = () => (
  <div className="border-t border-ej-line">
    {QUESTIONS.map((item) => (
      <details key={item.q} className="group border-b border-ej-line">
        <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-4 text-[17px] font-semibold text-ej-bone [&::-webkit-details-marker]:hidden">
          {item.q}
          <Plus className="h-5 w-5 shrink-0 text-ej-mute transition-transform duration-200 group-open:rotate-45" aria-hidden="true" />
        </summary>
        <p className="max-w-2xl pb-5 pr-8 text-[15px] leading-relaxed text-ej-mute">{item.a}</p>
      </details>
    ))}
  </div>
);

export default Faq;
