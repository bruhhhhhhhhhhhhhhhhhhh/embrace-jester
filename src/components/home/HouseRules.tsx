import JesterMark from "@/components/brand/JesterMark";

const RULES = [
  {
    rank: "K",
    title: "Printed when you order",
    body: "No warehouse of unsold tees. Yours gets made after you order it. Bespoke, technically.",
  },
  {
    rank: "Q",
    title: "Three colours, zero clash",
    body: "Black, bone and red. You can't get the fit wrong. We checked, in a mirror, for an unreasonable amount of time.",
  },
  {
    rank: "J",
    title: "Laugh first",
    body: "Somewhere between mewing tutorials and the PSL scale, it all got very serious. The jester noticed. Wear the joke before it wears you.",
  },
];

/** Brand voice instead of fake reviews: what we promise, said like we mean it. */
const HouseRules = () => (
  <section aria-labelledby="rules-title" className="bg-ej-black px-5 py-14 lg:px-8 lg:py-24">
    <div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
      <div className="relative overflow-hidden border border-ej-line">
        <picture>
          <img
            src="/img/hood-640.webp"
            srcSet="/img/hood-640.webp 640w, /img/hood-1200.webp 1200w"
            sizes="(min-width: 1024px) 40vw, 100vw"
            alt="A man in a black hoodie standing alone in an empty concrete room"
            loading="lazy"
            decoding="async"
            className="aspect-[4/5] h-full w-full object-cover object-[30%_50%] lg:aspect-auto"
          />
        </picture>
        <p className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ej-black/95 to-transparent px-5 pb-5 pt-16 font-display text-[34px] leading-none text-ej-bone">
          Not merch. A uniform.
        </p>
      </div>

      <div className="flex flex-col justify-center">
        <p className="label text-ej-mute">House rules</p>
        <h2 id="rules-title" className="mt-2 font-display text-[48px] font-normal normal-case leading-none tracking-normal text-ej-bone lg:text-[72px]">
          Rules of the court
        </h2>
        <ol className="mt-8 grid gap-3">
          {RULES.map((rule) => (
            <li key={rule.rank} className="relative flex gap-5 border border-ej-line bg-ej-card p-5 pr-6">
              <span aria-hidden="true" className="flex w-8 shrink-0 flex-col items-center font-display text-[34px] leading-none text-ej-bone">
                {rule.rank}
                <JesterMark className="mt-1.5 h-4 w-4" ink="#c8102e" bell="#efe9df" ground="#141312" />
              </span>
              <div>
                <h3 className="text-[17px] font-bold normal-case tracking-normal text-ej-bone">{rule.title}</h3>
                <p className="mt-1.5 text-[15px] leading-relaxed text-ej-mute">{rule.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </div>
  </section>
);

export default HouseRules;
