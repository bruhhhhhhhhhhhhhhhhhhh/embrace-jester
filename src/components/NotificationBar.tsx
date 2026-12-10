import { Link } from "react-router-dom";

/** Slim announcement line. Not sticky, so the phone keeps its screen for the product. */
const NotificationBar = () => (
  <aside aria-label="Announcement" className="bg-ej-red text-white">
    <p className="mx-auto flex min-h-9 max-w-7xl items-center justify-center gap-1.5 px-4 text-center text-[13px] font-semibold leading-tight">
      <span>Free US shipping over $100</span>
      <span aria-hidden="true">·</span>
      <Link
        to="/shipping"
        className="inline-flex min-h-6 items-center underline decoration-white/60 underline-offset-2 hover:decoration-white focus-visible:outline-white"
      >
        Details
      </Link>
    </p>
  </aside>
);

export default NotificationBar;
