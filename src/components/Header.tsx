import { Search, User, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import * as Dialog from "@radix-ui/react-dialog";
import { useCartState } from "@/components/cart/cart";
import { useAuth } from "@/components/auth/auth";
import Logo from "@/components/brand/Logo";
import { cn } from "@/lib/utils";

const PRIMARY_LINKS = [
  { label: "The deck", href: "/shop", rank: "A" },
  { label: "Drop 01", href: "/#drop-01", rank: "K" },
  { label: "How it’s made", href: "/#how-its-made", rank: "Q" },
  { label: "House rules", href: "/#house-rules", rank: "J" },
];

const HELP_LINKS = [
  { label: "Size guide", href: "/size-guide" },
  { label: "Shipping", href: "/shipping" },
  { label: "Returns", href: "/returns" },
  { label: "FAQ", href: "/faq" },
  { label: "Contact", href: "/contact" },
  { label: "Search", href: "/search" },
  { label: "Account", href: "/login" },
];

const iconButton =
  "relative inline-flex h-11 w-11 items-center justify-center rounded-full text-ej-bone transition-colors hover:bg-white/[0.07]";

type HeaderProps = {
  /** Sits over the hero: clear until the page scrolls. */
  overlay?: boolean;
};

/** Brand left, the bag right. The bag is your hand: its count sits on a bone chip. */
const Header = ({ overlay = false }: HeaderProps) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { count } = useCartState();
  const { user } = useAuth();
  const location = useLocation();

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname, location.hash]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const bagLabel = count === 1 ? "Bag, 1 item" : `Bag, ${count} items`;
  const clear = overlay && !scrolled && !menuOpen;

  return (
    <header
      className={cn(
        "sticky top-0 z-40 transition-[background-color,border-color,backdrop-filter] duration-300",
        clear ? "border-b border-transparent bg-transparent" : "border-b border-white/[0.06] bg-ej-black/80 backdrop-blur-xl"
      )}
    >
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded-full focus:bg-ej-bone focus:px-4 focus:py-2 focus:text-ej-black"
      >
        Skip to content
      </a>
      <div className="mx-auto flex h-[60px] max-w-7xl items-center justify-between gap-4 px-3 sm:px-5 lg:h-[68px] lg:px-8">
        <Link to="/" aria-label="Embrace Jester, home" className="group inline-flex min-h-11 items-center gap-2.5 rounded-full px-2 text-ej-bone">
          <Logo variant="face" label="" className="h-[30px] transition-transform duration-500 group-hover:rotate-180 lg:h-[34px]" />
          <span className="text-[14px] font-extrabold tracking-[0.01em] lg:text-[15px]">EMBRACE JESTER</span>
        </Link>

        <nav aria-label="Main" className="hidden items-center gap-1 lg:flex">
          {PRIMARY_LINKS.map((item) => (
            <NavLink
              key={item.href}
              to={item.href}
              end
              className={({ isActive }) =>
                cn(
                  "inline-flex min-h-11 items-center rounded-full px-4 text-[15px] font-semibold text-ej-bone/80 transition-colors hover:bg-white/[0.06] hover:text-ej-bone",
                  isActive && !item.href.includes("#") && "bg-white/[0.08] text-ej-bone"
                )
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-1">
          <Link to="/search" className={cn(iconButton, "hidden lg:inline-flex")} aria-label="Search">
            <Search className="h-5 w-5" aria-hidden="true" />
          </Link>
          <Link to="/login" className={cn(iconButton, "hidden lg:inline-flex")} aria-label={user ? "Account (signed in)" : "Account"}>
            <User className="h-5 w-5" aria-hidden="true" />
          </Link>
          <Link
            to="/bag"
            aria-label={bagLabel}
            className="inline-flex min-h-11 items-center gap-2 rounded-full px-3 text-[15px] font-semibold text-ej-bone transition-colors hover:bg-white/[0.07]"
          >
            Bag
            <span
              aria-hidden="true"
              className={cn(
                "num inline-flex h-[22px] min-w-[22px] items-center justify-center rounded-full px-1.5 text-[12px] font-extrabold",
                count > 0 ? "bg-ej-red text-white" : "bg-ej-bone text-ej-black"
              )}
            >
              {count}
            </span>
          </Link>

          <Dialog.Root open={menuOpen} onOpenChange={setMenuOpen}>
            <Dialog.Trigger asChild>
              <button type="button" className={cn(iconButton, "lg:hidden")} aria-label="Open menu">
                <span aria-hidden="true" className="flex w-5 flex-col gap-[5px]">
                  <span className="block h-[2px] w-full rounded-full bg-current" />
                  <span className="block h-[2px] w-3/4 rounded-full bg-current" />
                </span>
              </button>
            </Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Overlay className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm data-[state=open]:animate-in data-[state=open]:fade-in-0" />
              <Dialog.Content
                data-lenis-prevent
                className="fixed inset-0 z-50 flex flex-col bg-[radial-gradient(120%_70%_at_50%_0%,#211c18_0%,#0d0c0b_60%)] data-[state=open]:animate-in data-[state=open]:fade-in-0"
              >
                <div className="flex h-[60px] items-center justify-between px-3">
                  <Dialog.Title className="sr-only">Menu</Dialog.Title>
                  <Dialog.Description className="sr-only">Site navigation</Dialog.Description>
                  <Link to="/" aria-label="Embrace Jester, home" className="inline-flex min-h-11 items-center gap-2.5 px-2 text-ej-bone">
                    <Logo variant="face" label="" className="h-[30px]" />
                    <span className="text-[14px] font-extrabold">EMBRACE JESTER</span>
                  </Link>
                  <Dialog.Close asChild>
                    <button type="button" className={iconButton} aria-label="Close menu">
                      <X className="h-5 w-5" aria-hidden="true" />
                    </button>
                  </Dialog.Close>
                </div>
                <nav aria-label="Main" className="flex-1 overflow-y-auto px-5 pb-6 pt-4">
                  <ul className="grid gap-2.5">
                    {PRIMARY_LINKS.map((item, index) => (
                      <li key={item.href} className="ej-menu-card" style={{ animationDelay: `${60 + index * 60}ms` }}>
                        <Link
                          to={item.href}
                          className="ej-stock-ink flex min-h-[68px] items-center gap-4 rounded-2xl border border-white/[0.08] px-4 text-ej-bone shadow-card"
                        >
                          <span aria-hidden="true" className="flex w-7 flex-col items-center font-display text-[26px] leading-[0.85] text-ej-bone">
                            {item.rank}
                            <span className="ej-suit mt-1 !h-2 !w-2" />
                          </span>
                          <span className="font-display text-[32px] leading-none">{item.label}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                  <ul className="mt-8 grid grid-cols-2 gap-x-4">
                    {HELP_LINKS.map((item) => (
                      <li key={item.href}>
                        <Link to={item.href} className="flex min-h-11 items-center text-[16px] text-ej-bone/85 hover:text-ej-bone">
                          {item.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </nav>
                <div className="border-t border-white/[0.06] px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
                  <Link to="/bag" className="ej-btn ej-btn-bone w-full">
                    <span className="ej-suit" aria-hidden="true" />
                    {count ? `See your hand (${count})` : "Your hand is empty"}
                  </Link>
                  <p className="mt-3 text-center text-[13px] text-ej-mute">Free US shipping over $100</p>
                </div>
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
        </div>
      </div>
    </header>
  );
};

export default Header;
