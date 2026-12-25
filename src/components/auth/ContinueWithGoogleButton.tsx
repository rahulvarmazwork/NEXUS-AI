import React, { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export function ContinueWithGoogleButton({
  label = 'Continue with Google',
  mode = 'login',
  variant = 'light',
  onResult,
  className = '',
}: {
  label?: string;
  mode?: 'login' | 'link';
  /** 'light' = white button with subtle border (for light or dark surfaces) */
  variant?: 'light' | 'bordered';
  onResult?: (ok: boolean, error?: string) => void;
  className?: string;
}) {
  const { authConfig, backendAvailable, openGoogleOAuthPopup } = useAuth();
  const [busy, setBusy] = useState(false);

  const handleClick = async () => {
    setBusy(true);
    const res = await openGoogleOAuthPopup(mode);
    setBusy(false);
    onResult?.(res.ok, res.error);
  };

  return (
    <div className="space-y-1.5 w-full">
      <button
        type="button"
        disabled={busy}
        onClick={handleClick}
        className={`w-full h-11 px-4 rounded-xl text-sm font-semibold flex items-center justify-center gap-2.5 nx-btn cursor-pointer whitespace-nowrap ${
          variant === 'bordered'
            ? 'bg-white hover:bg-[#F5F7F6] text-[#14213D] border border-[#E3EAE6] shadow-[0_1px_2px_rgba(15,92,69,0.06)]'
            : 'bg-white hover:bg-slate-100 text-[#14213D] shadow-sm'
        } ${className}`}
      >
        {busy ? (
          <Loader2 className="w-4 h-4 animate-spin text-[#0F5C45] shrink-0" />
        ) : (
          <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
            <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z" />
            <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z" />
            <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z" />
            <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z" />
          </svg>
        )}
        <span>{busy ? 'Opening Google Sign-In…' : label}</span>
      </button>
      {!backendAvailable ? (
        <p className={`text-[11px] text-center ${variant === 'bordered' ? 'text-[#64748B]' : 'text-white/75'}`}>
          Requires connecting the Node.js auth backend (<code className="font-mono">VITE_API_BASE_URL</code>).
        </p>
      ) : (
        authConfig &&
        !authConfig.googleConfigured && (
          <p className={`text-[11px] text-center ${variant === 'bordered' ? 'text-[#64748B]' : 'text-white/75'}`}>
            Google sign-in requires connecting your Google client keys in Settings &gt; Secrets.
          </p>
        )
      )}
    </div>
  );
}
