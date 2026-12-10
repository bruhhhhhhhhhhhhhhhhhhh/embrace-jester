import SnapCarousel from "@/components/SnapCarousel";
import DropAlertForm from "@/components/DropAlertForm";
import GarmentFlat from "@/components/home/GarmentFlat";
import { DROP_01, dropPrint } from "@/data/drop01";

/** Drop 01 as tech flats, plus the alert list. Nothing here is for sale yet, and it says so. */
const DropPreview = () => (
  <section
    id="drop-01"
    aria-labelledby="drop-title"
    className="scroll-mt-16 border-y border-ej-line bg-[linear-gradient(180deg,#160a0c_0%,#0b0b0b_70%)] px-5 py-14 lg:px-8 lg:py-24"
  >
    <div className="mx-auto max-w-7xl">
      <div className="grid gap-6 lg:grid-cols-[1fr_minmax(0,420px)] lg:items-end lg:gap-16">
        <div>
          <p className="label text-ej-red-text">Coming soon · Not on sale yet</p>
          <h2 id="drop-title" className="mt-2 font-display text-[48px] font-normal normal-case leading-[0.95] tracking-normal text-ej-bone lg:text-[80px]">
            Drop 01: The Court
          </h2>
          <p className="mt-4 max-w-xl text-[16px] leading-relaxed text-ej-bone/85">
            Six new cards in black, bone and red. Small run, printed to order. The alert list gets the
            link before anyone else.
          </p>
        </div>
        <DropAlertForm source="drop-01" cta="Notify me" />
      </div>

      <SnapCarousel
        label="Drop 01 designs"
        className="mt-12"
        slideClassName="w-[76%] sm:w-[44%] lg:w-[calc((100%-3rem)/4)]"
        header={<p className="text-[14px] text-ej-mute">Tech flats. Real photos when the samples land.</p>}
      >
        {DROP_01.map((piece, index) => (
          <figure key={piece.slug} className="flex h-full flex-col border border-ej-line bg-ej-card">
            <div className="relative bg-[radial-gradient(circle_at_50%_40%,#2a2724_0,#161514_72%)] px-5 pb-3 pt-10">
              <span aria-hidden="true" className="absolute left-3 top-2 font-display text-[26px] leading-none text-ej-bone/80">
                {["K", "Q", "J", "10", "9", "A"][index]}
              </span>
              <GarmentFlat
                kind={piece.kind}
                fill={piece.fill}
                print={{ src: dropPrint(piece.slug) }}
                placement={piece.placement}
                className="mx-auto block h-auto w-full max-w-[260px]"
              />
            </div>
            <figcaption className="flex flex-1 flex-col border-t border-ej-line p-4">
              <p className="flex items-baseline justify-between gap-3">
                <span className="text-[16px] font-bold text-ej-bone">{piece.name}</span>
                <span className="text-[13px] text-ej-mute">{piece.garment}</span>
              </p>
              <p className="mt-1.5 text-[14px] leading-snug text-ej-mute">{piece.line}</p>
            </figcaption>
          </figure>
        ))}
      </SnapCarousel>
    </div>
  </section>
);

export default DropPreview;
