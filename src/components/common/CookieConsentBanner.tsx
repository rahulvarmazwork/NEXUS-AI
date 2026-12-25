import React, { useEffect, useState } from 'react';
import { Cookie } from 'lucide-react';
import { useNexus } from '../../context/NexusContext';

const CONSENT_STORAGE_KEY = 'nexus_cookie_consent_v1';

function readConsent(): boolean {
  try {
    return window.localStorage.getItem(CONSENT_STORAGE_KEY) === 'accepted';
  } catch {
    return false;
  }
}

export function CookieConsentBanner() {
  const { navigate, route } = useNexus();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!readConsent()) {
      setVisible(true);
    }
  }, []);

  if (!visible) return null;

  const handleAccept = () => {
    try {
      window.localStorage.setItem(CONSENT_STORAGE_KEY, 'accepted');
    } catch {
      // Ignore storage errors (private browsing, quota)
    }
    setVisible(false);
  };

  const handlePrivacyClick = () => {
    const clean = route.split('?')[0] || '/';
    if (clean !== '/privacy') {
      try {
        window.sessionStorage.setItem('nexus_privacy_return', route);
      } catch {
        // Ignore storage errors
      }
      navigate('/privacy');
    }
  };

  return (
    <div
      role="region"
      aria-label="Cookie consent"
      className="fixed inset-x-0 bottom-0 z-50 p-3 sm:p-5 pointer-events-none"
    >
      <div className="mx-auto max-w-4xl pointer-events-auto nx-alert-in rounded-2xl border border-[#E3EAE6] bg-white/95 backdrop-blur-md shadow-[0_14px_40px_rgba(20,33,61,0.14)] px-4 py-3.5 sm:px-5 sm:py-4 flex flex-col sm:flex-row sm:items-center gap-3.5 sm:gap-5">
        <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
          <div className="shrink-0 w-9 h-9 rounded-xl bg-[#E7F1EC] text-[#0F5C45] flex items-center justify-center mt-0.5 sm:mt-0">
            <Cookie className="w-4 h-4" aria-hidden="true" />
          </div>
          <p className="text-xs sm:text-sm leading-relaxed text-[#172B25]">
            We use cookies for essential website functions and to better understand how you use our
            site, so we can create the best possible experience for you
          </p>
        </div>

        <div className="flex items-center justify-end gap-3 shrink-0">
          <button
            type="button"
            onClick={handlePrivacyClick}
            className="text-xs sm:text-sm font-medium text-[#0F5C45] hover:text-[#0B4635] underline underline-offset-4 decoration-[#0F5C45]/40 hover:decoration-[#0F5C45] transition-colors cursor-pointer whitespace-nowrap px-1 py-1.5"
          >
            Privacy Policy
          </button>
          <button
            type="button"
            onClick={handleAccept}
            className="nx-btn px-4 py-2 rounded-xl bg-[#F28C28] hover:bg-[#DF7B1B] text-[#14213D] text-xs sm:text-sm font-semibold shadow-sm cursor-pointer whitespace-nowrap"
          >
            Got It
          </button>
        </div>
      </div>
    </div>
  );
}
