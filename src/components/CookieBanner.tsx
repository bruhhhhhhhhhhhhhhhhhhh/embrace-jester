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
      className="fixed inset-x-0 bottom-0 z-[70] border-t border-ej-line bg-ej-black pb-[env(safe-area-inset-bottom)] shadow-[0_-12px_32px_rgba(0,0,0,.6)]"
    >
      <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between lg:px-8">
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
        <div className="grid shrink-0 grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => handleConsent("essential_only")}
            className="h-11 border border-ej-field px-4 text-[13px] font-semibold text-ej-bone transition-colors hover:border-ej-bone"
          >
            Essential only
          </button>
          <button
            type="button"
            onClick={() => handleConsent("accepted")}
            className="h-11 bg-ej-bone px-4 text-[13px] font-semibold text-ej-black transition-colors hover:bg-white"
          >
            Accept all
          </button>
        </div>
      </div>
    </aside>
  );
};

export default CookieBanner;
