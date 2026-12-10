import { useRef } from "react";
import { Link } from "react-router-dom";
import { useCatalog } from "@/components/catalog/catalog";
import { formatMoney } from "@/lib/money";
import type { Product } from "@/data/products";
import JesterMark from "./JesterMark";
import "./court.css";

const RANKS = ["K", "Q", "J", "10", "9", "A"];
const TICKER = ["Jestermaxxing", "Mog responsibly", "The court is in session", "Stat check passed"];

const LOOKS = [
  { src: "/court/street.jpg", alt: "Man in a black coat on a wet street at night", caption: "After hours" },
  { src: "/court/set.jpg", alt: "Black hoodie and cargo set laid flat", caption: "The full hand" },
  { src: "/court/hood.jpg", alt: "Hooded look in an empty concrete room", caption: "Stat check hoodie" },
  { src: "/court/cargo.jpg", alt: "Black cargo trousers laid flat", caption: "Court cargo" },
];

const frontImage = (product: Product) =>
  product.gallery?.find((src) => src.includes("camera_label=front")) ?? product.views?.front ?? product.image;

const CourtCard = ({ product, rank }: { product: Product; rank: string }) => (
  <Link to={`/product/${product.id}`} className="ct-card">
    <div className="ct-art">
      <span className="ct-idx">
        {rank}
        <JesterMark className="ct-idx-mark" ink="#c8102e" bell="#efe9df" ground="#151413" />
      </span>
      <img src={frontImage(product)} alt={product.name} loading="lazy" />
    </div>
    <div className="ct-meta">
      <h3>{product.name}</h3>
      <span className="ct-price">{formatMoney(product.price)}</span>
    </div>
  </Link>
);

const CourtHome = () => {
  const { products, loading } = useCatalog();
  const lookRef = useRef<HTMLDivElement>(null);

  const stepLook = (dir: number) => {
    const el = lookRef.current;
    const first = el?.querySelector("figure");
    if (!el || !first) return;
    el.scrollBy({ left: dir * (first.clientWidth + 12), behavior: "smooth" });
  };

  return (
    <div className="court">
      <header className="ct-hero">
        <img src="/court/street.jpg" alt="Man in a black coat on a wet street at night" />
        <div className="ct-frame" aria-hidden="true">
          <span className="ct-corner ct-tl">
            J<JesterMark className="ct-corner-mark" ground="transparent" ink="#c8102e" bell="#efe9df" />
          </span>
          <span className="ct-corner ct-br">
            J<JesterMark className="ct-corner-mark" ground="transparent" ink="#c8102e" bell="#efe9df" />
          </span>
        </div>
        <div className="ct-hero-text">
          <h1 className="ct-bf">Embrace the jester.</h1>
          <p>Black uniforms for men who stopped pretending they don't care how they look.</p>
          <div className="ct-actions">
            <a className="ct-btn" href="#drop">
              Shop the deck
            </a>
            <Link className="ct-btn ct-ghost" to="/size-guide">
              Size guide
            </Link>
          </div>
        </div>
      </header>

      <div className="ct-ticker ct-bf" aria-hidden="true">
        <span>
          {[...TICKER, ...TICKER].map((t, i) => (
            <span key={i}>
              {t}
              <b>&#9824;</b>
            </span>
          ))}
        </span>
      </div>

      <section className="ct-band" id="drop">
        <div className="ct-wrap">
          <div className="ct-head">
            <h2 className="ct-bf">The deck</h2>
            <p>Heavyweight blanks, printed to order. When a card's run sells out, it leaves the deck.</p>
          </div>
          <div className="ct-deck">
            {products.map((p, i) => (
              <CourtCard key={p.id} product={p} rank={RANKS[i % RANKS.length]} />
            ))}
            <div className="ct-card ct-soon">
              <div className="ct-art">
                <JesterMark className="ct-soon-mark" ink="#efe9df" ground="#151413" />
              </div>
              <div className="ct-meta">
                <h3>Drop 01: The Court</h3>
                <span className="ct-price">Soon</span>
                <p>Six new cards. Join drop alerts in the footer to get it a day early.</p>
              </div>
            </div>
          </div>
          {loading && !products.length ? <p className="ct-note">Shuffling the deck...</p> : null}
        </div>
      </section>

      <section className="ct-band ct-tight">
        <div className="ct-wrap ct-split">
          <img src="/court/hood.jpg" alt="Hooded figure in an empty concrete room" loading="lazy" />
          <div className="ct-split-text">
            <h2 className="ct-bf">Not merch. A uniform.</h2>
            <p>
              Every piece is black, bone or red. Boxy shoulders, cropped hems, heavy fabric that holds a line.
              Nothing on it you'd have to explain at dinner, unless you want to.
            </p>
            <p>Wear one card, or the whole hand.</p>
          </div>
        </div>
      </section>

      <section className="ct-band ct-tight">
        <div className="ct-wrap">
          <div className="ct-head">
            <h2 className="ct-bf">Lookbook</h2>
            <div className="ct-look-ctl">
              <button type="button" aria-label="Previous look" onClick={() => stepLook(-1)}>
                &#8592;
              </button>
              <button type="button" aria-label="Next look" onClick={() => stepLook(1)}>
                &#8594;
              </button>
            </div>
          </div>
          <div
            className="ct-look"
            ref={lookRef}
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "ArrowRight") stepLook(1);
              if (e.key === "ArrowLeft") stepLook(-1);
            }}
          >
            {LOOKS.map((l) => (
              <figure key={l.src}>
                <img src={l.src} alt={l.alt} loading="lazy" />
                <figcaption>{l.caption}</figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};

export default CourtHome;
