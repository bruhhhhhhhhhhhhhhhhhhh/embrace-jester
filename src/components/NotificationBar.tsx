import { Link } from "react-router-dom";

/** Slim line with the one number that changes a basket. Not sticky, so the phone keeps its screen. */
const NotificationBar = () => (
  <aside aria-label="Announcement" className="border-b border-white/[0.06] bg-ej-felt">
    <p className="mx-auto flex min-h-9 max-w-7xl items-center justify-center gap-2 px-4 text-center text-[13px] font-medium leading-tight text-ej-mute">
      <span className="ej-suit !h-2 !w-2" aria-hidden="true" />
      <span>
        <b className="font-bold text-ej-bone">Free US shipping over $100.</b> $8 under.
      </span>
      <Link
        to="/shipping"
        className="inline-flex min-h-6 items-center text-ej-bone underline decoration-ej-bone/40 underline-offset-2 hover:decoration-ej-bone"
      >
        Details
      </Link>
    </p>
  </aside>
);

export default NotificationBar;
