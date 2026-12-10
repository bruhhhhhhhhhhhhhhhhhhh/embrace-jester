import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  CONSENT_EVENT_NAME,
  persistConsent,
  readStoredConsent,
  type ConsentStatus,
} from "@/lib/consent";
import { legal } from "@/config/legal";

const CookieBanner = () => {
  const [isVisible, setIsVisible] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    const syncVisibility = () => {
      const consent = readStoredConsent();
      setIsVisible(!consent);
      setIsLoaded(true);
    };

    syncVisibility();
    window.addEventListener(CONSENT_EVENT_NAME, syncVisibility);
    return () => {
      window.removeEventListener(CONSENT_EVENT_NAME, syncVisibility);
    };
  }, []);

  const handleConsent = (status: ConsentStatus) => {
    persistConsent(status);
    setIsVisible(false);
  };

  if (!isLoaded || !isVisible) return null;

  return (
    <aside
      aria-label="Cookie consent"
      className="fixed bottom-[max(.75rem,env(safe-area-inset-bottom))] left-3 right-3 z-[70] rounded-2xl border border-white/10 bg-ej-felt/95 shadow-[0_12px_40px_rgba(0,0,0,.6)] backdrop-blur-xl sm:left-5 sm:right-auto sm:max-w-[400px]"
    >
      <div className="flex flex-col gap-2.5 p-3.5">
        <p className="text-[13px] leading-snug text-ej-mute">
          Cookies keep your cart working.{" "}
          <Link className="text-ej-bone underline underline-offset-2" to="/cookies">
            Cookie policy
          </Link>
          {" · "}
          <Link className="text-ej-bone underline underline-offset-2" to={legal.privacyChoicesPath}>
            Privacy choices
          </Link>
        </p>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => handleConsent("essential_only")}
            className="h-11 rounded-full border border-ej-field px-4 text-[14px] font-semibold text-ej-bone transition-colors hover:border-ej-bone"
          >
            Essential only
          </button>
          <button
            type="button"
            onClick={() => handleConsent("accepted")}
            className="h-11 rounded-full bg-ej-bone px-4 text-[14px] font-bold text-ej-black transition-colors hover:bg-white"
          >
            Accept all
          </button>
        </div>
      </div>
    </aside>
  );
};

export default CookieBanner;
