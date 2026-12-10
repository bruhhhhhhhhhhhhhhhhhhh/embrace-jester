import { legal } from "@/config/legal";

const dashed = (value: string) => value.replace(/(\d)-(\d)/, "$1–$2");
const days = (value: string) => dashed(value.split(" ")[0]);

/**
 * Plain facts from the real blanks and the real policy (inventory.json descriptions and
 * src/config/legal.ts). The voice is in the headline; the numbers are in the grotesk.
 */
const FACTS = [
  {
    big: "6.1 oz",
    title: "Heavyweight cotton",
    body: "Ring-spun cotton tees, 6.1 oz per square yard, garment-dyed so they feel worn-in from the first day. Relaxed fit.",
  },
  {
    big: "DTF / DTG",
    title: "Printed to order",
    body: "Direct-to-film or direct-to-garment, depending on the piece. Nothing is printed until you order it.",
  },
  {
    big: days(legal.shippingPolicy.processingWindowBusinessDays),
    title: "Business days to make",
    body: "Our print partner makes your piece after you order. Then it ships.",
  },
  {
    big: days(legal.shippingPolicy.standardTransitBusinessDays),
    title: "Business days to arrive",
    body: `Standard US delivery after it ships. ${legal.shippingPolicy.estimatesDisclaimer}`,
  },
];

const HowItsMade = () => (
  <section id="how-its-made" aria-labelledby="made-title" className="scroll-mt-16 border-b border-white/5 py-16 lg:py-28">
    <div className="mx-auto max-w-7xl px-5 lg:px-8">
      <h2 id="made-title" className="font-display text-[40px] leading-none text-ej-bone lg:text-[72px]">
        How it's made.
      </h2>
      <p className="mt-4 max-w-[52ch] text-[16px] leading-relaxed text-ej-mute lg:text-[17px]">
        No warehouse of unsold tees getting mid. Here is exactly what you are buying.
      </p>
      <ol className="mt-10 grid gap-3 sm:grid-cols-2 lg:mt-14 lg:grid-cols-4 lg:gap-5">
        {FACTS.map((fact) => (
          <li
            key={fact.title}
            className="ej-stock-ink relative flex flex-col overflow-hidden rounded-card border border-white/[0.08] p-5 shadow-card lg:min-h-[300px] lg:p-6"
          >
            <span aria-hidden="true" className="ej-suit absolute right-5 top-5 !h-3 !w-3" />
            <p className="num whitespace-nowrap text-[44px] font-extrabold leading-none tracking-[-0.02em] text-ej-bone lg:text-[40px] xl:text-[46px]">{fact.big}</p>
            <h3 className="mt-3 text-[17px] font-bold text-ej-bone lg:mt-auto lg:pt-10">{fact.title}</h3>
            <p className="mt-1.5 text-[14px] leading-relaxed text-ej-mute">{fact.body}</p>
          </li>
        ))}
      </ol>
    </div>
  </section>
);

export default HowItsMade;
