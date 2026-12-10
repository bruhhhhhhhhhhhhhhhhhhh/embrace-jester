import { Menu, Search, ShoppingBag, User, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import * as Dialog from "@radix-ui/react-dialog";
import { useCartState } from "@/components/cart/cart";
import { useAuth } from "@/components/auth/auth";
import Wordmark from "@/components/brand/Wordmark";
import { cn } from "@/lib/utils";

const PRIMARY_LINKS = [
  { label: "Shop", href: "/shop" },
  { label: "Tees", href: "/shop/tees" },
  { label: "Drop 01", href: "/#drop-01" },
  { label: "About", href: "/about" },
];

const HELP_LINKS = [
  { label: "Size guide", href: "/size-guide" },
  { label: "Shipping", href: "/shipping" },
  { label: "Returns", href: "/returns" },
  { label: "FAQ", href: "/faq" },
  { label: "Contact", href: "/contact" },
];

const iconButton =
  "relative inline-flex h-11 w-11 items-center justify-center text-ej-bone transition-colors hover:text-white hover:bg-white/5";

const Header = () => {
  const [menuOpen, setMenuOpen] = useState(false);
  const { count } = useCartState();
  const { user } = useAuth();
  const location = useLocation();

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname, location.hash]);

  const cartLabel = count === 1 ? "Cart, 1 item" : `Cart, ${count} items`;

  return (
    <header className="sticky top-0 z-40 border-b border-ej-line bg-ej-black">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:bg-ej-bone focus:px-4 focus:py-2 focus:text-ej-black"
      >
        Skip to content
      </a>
      <div className="mx-auto grid h-14 max-w-7xl grid-cols-[1fr_auto_1fr] items-center px-2 sm:px-4 lg:h-16 lg:px-8">
        <div className="flex items-center">
          <Dialog.Root open={menuOpen} onOpenChange={setMenuOpen}>
            <Dialog.Trigger asChild>
              <button type="button" className={cn(iconButton, "lg:hidden")} aria-label="Open menu">
                <Menu className="h-5 w-5" aria-hidden="true" />
              </button>
            </Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Overlay className="fixed inset-0 z-50 bg-black/70 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
              <Dialog.Content className="fixed inset-y-0 left-0 z-50 flex w-[86%] max-w-sm flex-col border-r border-ej-line bg-ej-black data-[state=open]:animate-in data-[state=open]:slide-in-from-left">
                <div className="flex h-14 items-center justify-between border-b border-ej-line px-2">
                  <Dialog.Title className="sr-only">Menu</Dialog.Title>
                  <Dialog.Description className="sr-only">Site navigation</Dialog.Description>
                  <Link to="/" aria-label="Embrace Jester, home" className="inline-flex min-h-11 items-center px-2">
                    <Wordmark />
                  </Link>
                  <Dialog.Close asChild>
                    <button type="button" className={iconButton} aria-label="Close menu">
                      <X className="h-5 w-5" aria-hidden="true" />
                    </button>
                  </Dialog.Close>
                </div>
                <nav aria-label="Main" className="flex-1 overflow-y-auto px-5 py-6">
                  <ul className="space-y-1">
                    {PRIMARY_LINKS.map((item) => (
                      <li key={item.href}>
                        <Link
                          to={item.href}
                          className="flex min-h-12 items-center text-2xl font-extrabold uppercase text-ej-bone font-wide hover:text-white"
                        >
                          {item.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                  <p className="label mt-10 text-ej-mute">Help</p>
                  <ul className="mt-3 space-y-1">
                    {HELP_LINKS.map((item) => (
                      <li key={item.href}>
                        <Link
                          to={item.href}
                          className="flex min-h-11 items-center text-base text-ej-bone hover:text-white"
                        >
                          {item.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </nav>
                <div className="border-t border-ej-line px-5 py-4 text-sm text-ej-mute">
                  Free US shipping over $100
                </div>
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>

          <nav aria-label="Main" className="hidden items-center gap-7 lg:flex">
            {PRIMARY_LINKS.map((item) => (
              <NavLink
                key={item.href}
                to={item.href}
                end
                className={({ isActive }) =>
                  cn(
                    "label inline-flex min-h-11 items-center border-b-2 border-transparent text-ej-bone/80 transition-colors hover:text-ej-bone",
                    isActive && item.href !== "/#drop-01" && "border-ej-bone text-ej-bone"
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        </div>

        <Link to="/" aria-label="Embrace Jester, home" className="inline-flex min-h-11 items-center px-1">
          <Wordmark />
        </Link>

        <div className="flex items-center justify-end">
          <Link to="/search" className={cn(iconButton, "hidden sm:inline-flex")} aria-label="Search">
            <Search className="h-5 w-5" aria-hidden="true" />
          </Link>
          <Link to="/login" className={cn(iconButton, "hidden sm:inline-flex")} aria-label={user ? "Account (signed in)" : "Account"}>
            <User className="h-5 w-5" aria-hidden="true" />
          </Link>
          <Link to="/cart" className={iconButton} aria-label={cartLabel}>
            <ShoppingBag className="h-5 w-5" aria-hidden="true" />
            {count > 0 ? (
              <span
                aria-hidden="true"
                className="absolute right-1 top-1.5 flex h-[18px] min-w-[18px] items-center justify-center bg-ej-red px-1 text-[11px] font-bold leading-none text-white"
              >
                {count}
              </span>
            ) : null}
          </Link>
        </div>
      </div>
    </header>
  );
};

export default Header;
