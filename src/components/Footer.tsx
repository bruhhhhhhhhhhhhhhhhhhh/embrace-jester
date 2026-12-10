import { Link } from "react-router-dom";
import { legal } from "@/config/legal";
import DropAlertForm from "@/components/DropAlertForm";
import Wordmark from "@/components/brand/Wordmark";

const SHOP_LINKS = [
  { label: "Shop all", to: "/shop" },
  { label: "Tees", to: "/shop/tees" },
  { label: "Drop 01: The Court", to: "/#drop-01" },
  { label: "About", to: "/about" },
];

const HELP_LINKS = [
  { label: "Size guide", to: "/size-guide" },
  { label: "Shipping", to: "/shipping" },
  { label: "Returns & exchanges", to: "/returns" },
  { label: "FAQ", to: "/faq" },
  { label: "Contact", to: "/contact" },
];

const LEGAL_LINKS = [
  { label: "Privacy", to: "/privacy" },
  { label: "Your privacy choices", to: legal.privacyChoicesPath },
  { label: "Cookies", to: "/cookies" },
  { label: "Terms", to: "/terms" },
  { label: "Accessibility", to: legal.accessibilityPath },
  { label: "Review policy", to: legal.reviewPolicyPath },
];

const SOCIAL_LINKS = [
  { label: "Instagram", platform: "instagram", href: import.meta.env.VITE_SOCIAL_INSTAGRAM_URL || "https://instagram.com/embracejester" },
  { label: "TikTok", platform: "tiktok", href: import.meta.env.VITE_SOCIAL_TIKTOK_URL || "https://tiktok.com/@embracejester" },
  { label: "X", platform: "x", href: import.meta.env.VITE_SOCIAL_X_URL || "https://x.com/embracejester" },
  { label: "Discord", platform: "discord", href: import.meta.env.VITE_SOCIAL_DISCORD_URL || "https://discord.gg/embracejester" },
].filter((entry) => Boolean(entry.href));

const withUtm = (url: string, platform: string) => {
  try {
    const parsed = new URL(url);
    parsed.searchParams.set("utm_source", "site");
    parsed.searchParams.set("utm_medium", "footer");
    parsed.searchParams.set("utm_campaign", "social");
    parsed.searchParams.set("utm_content", platform);
    return parsed.toString();
  } catch {
    return url;
  }
};

const linkClass = "inline-flex min-h-10 items-center text-[15px] text-ej-bone/85 transition-colors hover:text-white";

const Footer = () => (
  <footer className="border-t border-ej-line bg-ej-black">
    <div className="mx-auto max-w-7xl px-5 pb-10 pt-14 lg:px-8 lg:pt-20">
      <div className="grid gap-12 lg:grid-cols-[1.2fr_1fr] lg:gap-20">
        <div>
          <p className="font-display text-[44px] leading-[0.95] text-ej-bone sm:text-6xl">Embrace the jester.</p>
          <p className="mt-4 max-w-md text-[15px] leading-relaxed text-ej-mute">
            Drops are small and printed to order. The list hears first, then everyone else.
          </p>
          <DropAlertForm source="footer" className="mt-6 max-w-md" />
        </div>

        <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
          <nav aria-labelledby="footer-shop">
            <h2 id="footer-shop" className="label text-ej-mute">Shop</h2>
            <ul className="mt-3">
              {SHOP_LINKS.map((item) => (
                <li key={item.to}>
                  <Link to={item.to} className={linkClass}>{item.label}</Link>
                </li>
              ))}
            </ul>
          </nav>
          <nav aria-labelledby="footer-help">
            <h2 id="footer-help" className="label text-ej-mute">Help</h2>
            <ul className="mt-3">
              {HELP_LINKS.map((item) => (
                <li key={item.to}>
                  <Link to={item.to} className={linkClass}>{item.label}</Link>
                </li>
              ))}
            </ul>
          </nav>
          <nav aria-labelledby="footer-social" className="col-span-2 sm:col-span-1">
            <h2 id="footer-social" className="label text-ej-mute">Follow</h2>
            <ul className="mt-3 flex flex-wrap gap-x-6 sm:block">
              {SOCIAL_LINKS.map((item) => (
                <li key={item.platform}>
                  <a href={withUtm(item.href, item.platform)} target="_blank" rel="noreferrer" className={linkClass}>
                    {item.label}
                    <span className="sr-only"> (opens in a new tab)</span>
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </div>

      <div className="mt-14 flex flex-col gap-6 border-t border-ej-line pt-6 lg:flex-row lg:items-center lg:justify-between">
        <Link to="/" aria-label="Embrace Jester, home" className="inline-flex min-h-11 w-fit items-center">
          <Wordmark />
        </Link>
        <nav aria-label="Legal">
          <ul className="flex flex-wrap gap-x-5 gap-y-1">
            {LEGAL_LINKS.map((item) => (
              <li key={item.to}>
                <Link to={item.to} className="inline-flex min-h-8 items-center text-[13px] text-ej-mute hover:text-ej-bone">
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
      <p className="mt-4 text-[13px] text-ej-mute">
        © {new Date().getFullYear()} {legal.legalFooterName}. Payments secured by Stripe.
      </p>
    </div>
  </footer>
);

export default Footer;
