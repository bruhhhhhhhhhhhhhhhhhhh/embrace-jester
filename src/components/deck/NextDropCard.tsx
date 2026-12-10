import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import Logo from "@/components/brand/Logo";
import { cn } from "@/lib/utils";

/** The card at the end of every hand: face down, it is the next drop. Not for sale, and it says so. */
const NextDropCard = ({ className, compact = false }: { className?: string; compact?: boolean }) => (
  <Link
    to="/#drop-01"
    className={cn(
      "ej-back group relative flex aspect-[5/7] flex-col items-center justify-center overflow-hidden rounded-card shadow-card",
      className
    )}
  >
    <span
      className={cn(
        "flex flex-col items-center justify-center rounded-[50%] border-2 border-ej-bone bg-[#120f0e] text-center shadow-[0_10px_30px_rgba(0,0,0,.5)] transition-transform duration-500 group-hover:scale-[1.03]",
        compact ? "h-[70%] w-[78%] px-2" : "h-[66%] w-[74%] px-4"
      )}
    >
      <Logo variant="face" label="" className={cn("text-ej-bone", compact ? "h-9" : "h-14")} />
      <span className={cn("mt-2 font-bold text-ej-bone", compact ? "text-[13px]" : "text-[16px]")}>Next: Drop 01</span>
      <span className={cn("mt-0.5 text-ej-mute", compact ? "text-[11px]" : "text-[13px]")}>Not on sale yet</span>
      <span
        className={cn(
          "mt-2 inline-flex items-center gap-1 font-semibold text-ej-bone underline decoration-ej-bone/40 underline-offset-4 group-hover:decoration-ej-bone",
          compact ? "text-[12px]" : "text-[14px]"
        )}
      >
        Get the alert <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
      </span>
    </span>
  </Link>
);

export default NextDropCard;
