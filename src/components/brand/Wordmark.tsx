import JesterMark from "@/components/brand/JesterMark";
import { cn } from "@/lib/utils";

/** Mark plus blackletter name. Decorative text: wrap it in a labelled link. */
const Wordmark = ({ className }: { className?: string }) => (
  <span className={cn("inline-flex items-center gap-2", className)} aria-hidden="true">
    <JesterMark className="h-6 w-6 shrink-0" ink="#efe9df" bell="#c8102e" ground="#0b0b0b" />
    <span className="font-display text-[26px] leading-none text-ej-bone">Embrace Jester</span>
  </span>
);

export default Wordmark;
