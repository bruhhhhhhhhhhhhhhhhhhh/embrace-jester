import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import NotificationBar from "@/components/NotificationBar";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import Hero from "@/components/home/Hero";
import Ticker from "@/components/home/Ticker";
import Deck from "@/components/home/Deck";
import DropPreview from "@/components/home/DropPreview";
import HouseRules from "@/components/home/HouseRules";
import Band from "@/components/home/Band";
import Faq from "@/components/home/Faq";

const Index = () => {
  const { hash } = useLocation();

  // Links like /#drop-01 land on the section, also when coming from another page.
  useEffect(() => {
    if (!hash) return;
    const target = document.getElementById(hash.slice(1));
    if (!target) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    requestAnimationFrame(() => target.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" }));
  }, [hash]);

  return (
    <div className="min-h-screen bg-ej-black">
      <NotificationBar />
      <Header />
      <main id="main">
        <Hero />
        <Ticker />
        <Deck />
        <DropPreview />
        <HouseRules />
        <Band />
        <Faq />
      </main>
      <Footer />
    </div>
  );
};

export default Index;
