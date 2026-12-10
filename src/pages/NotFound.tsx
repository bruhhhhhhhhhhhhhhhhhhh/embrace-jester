import { Link, useLocation } from "react-router-dom";
import { useEffect } from "react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import NextDropCard from "@/components/deck/NextDropCard";

const NotFound = () => {
  const location = useLocation();

  useEffect(() => {
    console.error("404 Error: User attempted to access non-existent route:", location.pathname);
  }, [location.pathname]);

  return (
    <div className="min-h-screen">
      <Header />
      <main id="main" className="mx-auto grid max-w-5xl items-center gap-10 px-5 py-16 md:grid-cols-[1fr_260px] lg:py-24">
        <div>
          <p className="text-[14px] font-semibold text-ej-mute">404</p>
          <h1 className="mt-2 font-display text-[48px] leading-none text-ej-bone lg:text-[80px]">This card left the deck.</h1>
          <p className="mt-4 max-w-md text-[16px] text-ej-mute">The page you asked for is not here. The rest of the deck is.</p>
          <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-3">
            <Link to="/shop" className="ej-btn ej-btn-bone">
              <span className="ej-suit" aria-hidden="true" />
              See the deck
            </Link>
            <Link to="/" className="ej-link inline-flex min-h-11 items-center text-[15px] font-semibold text-ej-bone">
              Home
            </Link>
          </div>
        </div>
        <NextDropCard className="hidden md:flex" />
      </main>
      <Footer />
    </div>
  );
};

export default NotFound;
