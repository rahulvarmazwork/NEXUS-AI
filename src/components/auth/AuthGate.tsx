import React, { useState } from 'react';
import { AlertCircle, Lock, ShieldAlert } from 'lucide-react';
import { ROLE_LABELS, useAuth, type AppRole } from '../../context/AuthContext';
import { useNexus } from '../../context/NexusContext';
import { ContinueWithGoogleButton } from './ContinueWithGoogleButton';

export function AuthGate({
  children,
  allowedRoles,
  title = 'Sign in required',
  description = 'This area contains private account data or protected workspace controls.',
}: {
  children: React.ReactNode;
  allowedRoles?: AppRole[];
  title?: string;
  description?: string;
}) {
  const { user, loading, backendAvailable } = useAuth();
  const { navigate, notify } = useNexus();
  const [googleError, setGoogleError] = useState<string | null>(null);

  if (loading) {
    return (
      <div className="bg-white border border-[#E3EAE6] rounded-2xl p-10 text-center text-sm text-[#64748B]">
        Verifying session…
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-md mx-auto my-8 bg-[#0F5C45] text-white border border-[#0B4635] rounded-2xl p-6 sm:p-8 text-center space-y-5 shadow-[0_20px_50px_rgba(15,92,69,0.18)]">
        <div className="w-12 h-12 mx-auto rounded-xl bg-white/12 border border-white/20 flex items-center justify-center">
          <Lock className="w-5 h-5 text-[#F28C28]" />
        </div>
        <div className="space-y-1.5">
          <h2 className="font-display text-xl font-bold">{title}</h2>
          <p className="text-xs sm:text-sm text-white/80 leading-relaxed">{description}</p>
        </div>

        {!backendAvailable && (
          <div className="flex items-start gap-2 p-3 rounded-xl bg-amber-950/60 border border-amber-700/70 text-xs text-amber-100 text-left leading-relaxed">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#F28C28]" />
            <span>
              Static frontend preview detected: account sessions and SQLite storage require the Node.js backend (<code className="font-mono">server.ts</code>) or <code className="font-mono">VITE_API_BASE_URL</code>.
            </span>
          </div>
        )}

        {googleError && (
          <div role="alert" className="flex items-start gap-2 p-3 rounded-xl bg-red-950/60 border border-red-800 text-xs text-red-100 text-left">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{googleError}</span>
          </div>
        )}

        <ContinueWithGoogleButton
          variant="light"
          onResult={(ok, err) => {
            if (ok) {
              setGoogleError(null);
              notify('Signed in with Google');
            } else if (err && err !== 'Sign-in window closed.') {
              setGoogleError(err);
            }
          }}
        />

        <div className="flex items-center gap-3 text-[11px] text-white/60">
          <div className="flex-1 border-t border-white/15" />
          <span>or email</span>
          <div className="flex-1 border-t border-white/15" />
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={() => navigate('/login')}
            className="w-full sm:flex-1 px-5 py-2.5 rounded-xl bg-[#F28C28] hover:bg-[#DF7B1B] text-[#14213D] text-sm font-semibold transition-colors cursor-pointer"
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => navigate('/register')}
            className="w-full sm:flex-1 px-5 py-2.5 rounded-xl bg-white/12 hover:bg-white/20 border border-white/20 text-white text-sm font-medium transition-colors cursor-pointer"
          >
            Create Account
          </button>
        </div>
      </div>
    );
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return (
      <div className="max-w-lg mx-auto my-8 bg-white border border-red-200 rounded-2xl p-6 sm:p-8 text-center space-y-4">
        <div className="w-12 h-12 mx-auto rounded-xl bg-red-50 border border-red-200 flex items-center justify-center">
          <ShieldAlert className="w-5 h-5 text-[#B91C1C]" />
        </div>
        <div className="space-y-1.5">
          <h2 className="font-display text-lg font-bold text-[#14213D]">Restricted Access</h2>
          <p className="text-xs sm:text-sm text-[#64748B] leading-relaxed">
            Your current server-verified role is <strong>{ROLE_LABELS[user.role]}</strong>. This section requires{' '}
            <strong>{allowedRoles.map((r) => ROLE_LABELS[r]).join(' or ')}</strong> privileges.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/account')}
          className="px-4 py-2 rounded-xl bg-[#0F5C45] hover:bg-[#0B4635] text-white text-xs font-semibold cursor-pointer"
        >
          Open My Account
        </button>
      </div>
    );
  }

  return <>{children}</>;
}
