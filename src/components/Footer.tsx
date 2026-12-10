import { Link } from "react-router-dom";
import { legal } from "@/config/legal";
import DropAlertForm from "@/components/DropAlertForm";
import Logo from "@/components/brand/Logo";

const SHOP_LINKS = [
  { label: "The deck", to: "/shop" },
  { label: "Tees", to: "/shop/tees" },
  { label: "Drop 01: The Court", to: "/#drop-01" },
  { label: "How it’s made", to: "/#how-its-made" },
  { label: "About", to: "/about" },
];

const HELP_LINKS = [
  { label: "Size guide", to: "/size-guide" },
  { label: "Shipping", to: "/shipping" },
  { label: "Returns", to: "/returns" },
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

const linkClass = "inline-flex min-h-10 items-center text-[15px] text-ej-bone/85 transition-colors hover:text-ej-bone";

const Footer = () => (
  <footer className="relative overflow-hidden border-t border-white/[0.06] bg-[radial-gradient(80%_60%_at_80%_100%,#1f1a16_0%,#0d0c0b_70%)]">
    <div className="mx-auto max-w-7xl px-5 pb-10 pt-16 lg:px-8 lg:pt-24">
      <div className="grid gap-14 lg:grid-cols-[1.1fr_1fr] lg:gap-20">
        <div>
          <p className="font-display text-[44px] leading-[0.95] text-ej-bone lg:text-[80px]">
            Embrace
            <br />
            the jester.
          </p>
          <p className="mt-5 max-w-md text-[15px] leading-relaxed text-ej-mute">
            Drops are small and printed to order. The list hears first, then everyone else.
          </p>
          <DropAlertForm source="footer" className="mt-6 max-w-md" />
        </div>

        <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
          <nav aria-labelledby="footer-shop">
            <h2 id="footer-shop" className="text-[13px] font-semibold text-ej-mute">Shop</h2>
            <ul className="mt-3">
              {SHOP_LINKS.map((item) => (
                <li key={item.to}>
                  <Link to={item.to} className={linkClass}>{item.label}</Link>
                </li>
              ))}
            </ul>
          </nav>
          <nav aria-labelledby="footer-help">
            <h2 id="footer-help" className="text-[13px] font-semibold text-ej-mute">Help</h2>
            <ul className="mt-3">
              {HELP_LINKS.map((item) => (
                <li key={item.to}>
                  <Link to={item.to} className={linkClass}>{item.label}</Link>
                </li>
              ))}
            </ul>
          </nav>
          <nav aria-labelledby="footer-social" className="col-span-2 sm:col-span-1">
            <h2 id="footer-social" className="text-[13px] font-semibold text-ej-mute">Follow</h2>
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

      <div className="mt-16 flex flex-col gap-8 border-t border-white/[0.06] pt-8 lg:flex-row lg:items-end lg:justify-between">
        <Link to="/" aria-label="Embrace Jester, home" className="inline-flex w-fit text-ej-bone">
          <Logo variant="lockup" label="" className="h-20 lg:h-24" />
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
