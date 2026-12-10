import type { CartItem } from "@/components/cart/cart";
import { printifyImage } from "@/lib/images";
import { cn } from "@/lib/utils";

type MiniHandProps = {
  items: Pick<CartItem, "image" | "variantKey" | "name">[];
  /** Card width in px. */
  size?: number;
  max?: number;
  className?: string;
  spread?: number;
};

/** The bag as a fanned hand of small cards. Decorative: the list next to it carries the words. */
const MiniHand = ({ items, size = 34, max = 5, className, spread = 9 }: MiniHandProps) => {
  const shown = items.slice(-max);
  const mid = (shown.length - 1) / 2;
  const height = Math.round(size * 1.4);
  return (
    <span
      aria-hidden="true"
      className={cn("relative inline-block shrink-0", className)}
      style={{ width: size + Math.max(0, shown.length - 1) * size * 0.42 + 8, height: height + 8 }}
    >
      {shown.map((item, index) => (
        <span
          key={item.variantKey}
          className="ej-stock-ink absolute bottom-0 block overflow-hidden rounded-[5px] border border-white/15 shadow-[0_4px_10px_rgba(0,0,0,.5)]"
          style={{
            width: size,
            height,
            left: index * size * 0.42 + 4,
            transform: `rotate(${(index - mid) * spread}deg)`,
            transformOrigin: "50% 120%",
          }}
        >
          <img
            src={printifyImage(item.image, 200)}
            alt=""
            loading="lazy"
            decoding="async"
            className="absolute inset-x-[3px] top-[3px] aspect-square w-[calc(100%-6px)] rounded-[3px] object-cover"
          />
        </span>
      ))}
    </span>
  );
};

export default MiniHand;
