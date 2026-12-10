/** Full-bleed pause between sections. One line, big. */
const Band = () => (
  <section aria-label="Mog responsibly" className="relative isolate overflow-hidden border-y border-ej-line">
    <img
      src="/img/set-640.webp"
      srcSet="/img/set-640.webp 640w, /img/set-1200.webp 1200w"
      sizes="100vw"
      alt=""
      loading="lazy"
      decoding="async"
      className="absolute inset-0 -z-10 h-full w-full object-cover object-[60%_50%]"
    />
    <div aria-hidden="true" className="absolute inset-0 -z-10 bg-ej-black/55" />
    <div className="mx-auto flex min-h-[360px] max-w-7xl flex-col items-center justify-center px-5 py-16 text-center lg:min-h-[520px]">
      <p className="font-display text-[64px] leading-[0.9] text-ej-bone lg:text-[120px]">Mog responsibly.</p>
      <p className="label mt-5 text-ej-bone">Frame checks are not a weapon</p>
    </div>
  </section>
);

export default Band;
