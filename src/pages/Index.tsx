import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import Hero from "@/components/home/Hero";
import TheHand from "@/components/home/TheHand";
import DropPreview from "@/components/home/DropPreview";
import HowItsMade from "@/components/home/HowItsMade";
import HouseRules from "@/components/home/HouseRules";
import { scrollToTarget } from "@/lib/motion";

const Index = () => {
  const { hash } = useLocation();

  // Links like /#drop-01 land on the section, also when coming from another page.
  useEffect(() => {
    if (!hash) return;
    const target = document.getElementById(hash.slice(1));
    if (!target) return;
    requestAnimationFrame(() => scrollToTarget(target));
  }, [hash]);

  return (
    <div className="min-h-screen">
      <Header overlay />
      <main id="main">
        <Hero />
        <TheHand />
        <DropPreview />
        <HowItsMade />
        <HouseRules />
      </main>
      <Footer />
    </div>
  );
};

export default Index;
