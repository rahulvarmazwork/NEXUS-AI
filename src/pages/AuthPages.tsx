import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { apiFetch, useAuth } from '../context/AuthContext';
import { readApiJson } from '../utils/apiBase';
import { useNexus } from '../context/NexusContext';

type AuthMode = 'login' | 'register' | 'forgot' | 'reset' | 'verify' | 'bootstrap';

function AuthShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  const { navigate } = useNexus();
  const { backendAvailable } = useAuth();
  return (
    <div className="min-h-screen nexus-hero-gradient text-white flex flex-col justify-between p-4 sm:p-6">
      <div className="flex items-center justify-between max-w-5xl w-full mx-auto">
        <button
          type="button"
          onClick={() => navigate('/')}
          className="inline-flex items-center gap-2 text-xs font-medium text-white/80 hover:text-white cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to NEXUS AI</span>
        </button>
        <button
          type="button"
          onClick={() => navigate('/')}
          className="flex items-center gap-2 cursor-pointer"
        >
          <svg width="26" height="26" viewBox="0 0 28 28" fill="none" aria-hidden="true">
            <rect width="28" height="28" rx="7" fill="#F28C28" />
            <path d="M7 20V8L14 16L21 8V20" stroke="#14213D" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span className="font-display text-base font-bold tracking-tight text-white">NEXUS AI</span>
        </button>
      </div>

      <div className="w-full max-w-md mx-auto my-8 bg-[#0B3D2E]/95 border border-white/15 rounded-2xl p-6 sm:p-8 shadow-2xl space-y-6 nx-modal-in">
        <div className="space-y-1.5">
          <h1 className="font-display text-2xl font-bold tracking-tight text-white">{title}</h1>
          <p className="text-xs sm:text-sm text-white/75 leading-relaxed">{subtitle}</p>
        </div>
        {!backendAvailable && (
          <div className="flex items-start gap-2 p-3 rounded-lg bg-amber-950/60 border border-amber-700/70 text-xs text-amber-100 leading-relaxed">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#F28C28]" />
            <span>
              Static Netlify preview detected: account login, registration, and SQLite sessions require running the Node.js backend (<code className="font-mono">server.ts</code>) or setting <code className="font-mono">VITE_API_BASE_URL</code>. Explore all intelligence dashboards without signing in.
            </span>
          </div>
        )}
        {children}
      </div>

      <footer className="max-w-5xl w-full mx-auto text-center text-[11px] text-white/55">
        Zero-cost server-verified authentication · Passwords hashed with scrypt · No credentials stored in browser storage
      </footer>
    </div>
  );
}

function GoogleButton({
  onResult,
  label = 'Continue with Google',
}: {
  onResult: (ok: boolean, error?: string) => void;
  label?: string;
}) {
  const { authConfig, backendAvailable, openGoogleOAuthPopup } = useAuth();
  const [busy, setBusy] = useState(false);

  const handleClick = async () => {
    setBusy(true);
    const res = await openGoogleOAuthPopup('login');
    setBusy(false);
    onResult(res.ok, res.error);
  };

  return (
    <div className="space-y-1.5">
      <button
        type="button"
        disabled={busy}
        onClick={handleClick}
        className="w-full h-11 rounded-lg bg-white hover:bg-slate-100 text-[#14213D] text-sm font-semibold flex items-center justify-center gap-2.5 transition-colors cursor-pointer disabled:opacity-60"
      >
        <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
          <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z" />
          <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z" />
          <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z" />
          <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z" />
        </svg>
        <span>{busy ? 'Opening Google Sign-In…' : label}</span>
      </button>
      {!backendAvailable ? (
        <p className="text-[11px] text-amber-200/90 text-center">
          Google Sign-In requires connecting your Node.js backend (<code className="font-mono">VITE_API_BASE_URL</code>).
        </p>
      ) : (
        authConfig &&
        !authConfig.googleConfigured && (
          <p className="text-[11px] text-slate-300 text-center">
            Google sign-in is optional and not connected yet. You can use email and password right away.
          </p>
        )
      )}
    </div>
  );
}

function PasswordStrengthMeter({ password }: { password: string }) {
  const score = useMemo(() => {
    let s = 0;
    if (password.length >= 10) s++;
    if (/[A-Z]/.test(password)) s++;
    if (/[a-z]/.test(password)) s++;
    if (/\d/.test(password)) s++;
    if (/[^a-zA-Z0-9]/.test(password)) s++;
    return s;
  }, [password]);

  if (!password) return null;
  const label = score <= 2 ? 'Weak' : score === 3 ? 'Fair' : score === 4 ? 'Strong' : 'Very strong';
  const color = score <= 2 ? 'bg-red-500' : score === 3 ? 'bg-amber-500' : 'bg-emerald-500';
  return (
    <div className="space-y-1">
      <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
        <div className={`h-full transition-all ${color}`} style={{ width: `${(score / 5) * 100}%` }} />
      </div>
      <div className="text-[11px] text-slate-400">Password strength: <span className="text-slate-200 font-medium">{label}</span> (min 10 chars, upper, lower, number)</div>
    </div>
  );
}

export function AuthPage({ mode, tokenParam }: { mode: AuthMode; tokenParam?: string }) {
  const { authConfig, refreshAuth, refreshConfig } = useAuth();
  const { navigate, notify } = useNexus();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [accountType, setAccountType] = useState<'individual_user' | 'business_supplier'>('individual_user');
  const [phone, setPhone] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [businessCategory, setBusinessCategory] = useState('');
  const [bootstrapPasscode, setBootstrapPasscode] = useState('');
  const [showPw, setShowPw] = useState(false);

  const [mfaChallengeToken, setMfaChallengeToken] = useState<string | null>(null);
  const [mfaCode, setMfaCode] = useState('');

  const [tokenInput, setTokenInput] = useState(tokenParam || '');
  const [previewToken, setPreviewToken] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    setError(null);
    setSuccessMsg(null);
    setPreviewToken(null);
    setMfaChallengeToken(null);
    if (tokenParam) setTokenInput(tokenParam);
  }, [mode, tokenParam]);

  // Auto-submit email verification if token arrives in URL
  useEffect(() => {
    if (mode !== 'verify' || !tokenParam) return;
    void (async () => {
      setSubmitting(true);
      try {
        const resp = await apiFetch('/api/auth/verify-email', {
          method: 'POST',
          body: JSON.stringify({ token: tokenParam }),
        });
        const parsed = await readApiJson<{ error?: string; message?: string }>(resp);
        if (!parsed.ok) setError(parsed.error || 'Verification failed.');
        else {
          setSuccessMsg(parsed.data.message || 'Email verified!');
          await refreshAuth();
        }
      } catch {
        setError('Could not verify email right now.');
      } finally {
        setSubmitting(false);
      }
    })();
  }, [mode, tokenParam, refreshAuth]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const resp = await apiFetch('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      const parsed = await readApiJson<{
        error?: string;
        mfaRequired?: boolean;
        challengeToken?: string;
        suspiciousAlert?: string | null;
      }>(resp);
      if (!parsed.ok) {
        setError(parsed.error || 'Invalid email or password.');
        return;
      }
      const data = parsed.data;
      if (data.mfaRequired && data.challengeToken) {
        setMfaChallengeToken(data.challengeToken);
        return;
      }
      await refreshAuth();
      if (data.suspiciousAlert) {
        notify(`Security alert: ${data.suspiciousAlert}`);
      } else {
        notify('Signed in successfully');
      }
      navigate('/account');
    } catch {
      setError('Network error while signing in.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleMfaSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mfaChallengeToken) return;
    setError(null);
    setSubmitting(true);
    try {
      const resp = await apiFetch('/api/auth/login/mfa', {
        method: 'POST',
        body: JSON.stringify({ challengeToken: mfaChallengeToken, code: mfaCode }),
      });
      const parsed = await readApiJson<{ error?: string; usedBackupCode?: boolean }>(resp);
      if (!parsed.ok) {
        setError(parsed.error || 'Invalid MFA code.');
        return;
      }
      await refreshAuth();
      notify(parsed.data.usedBackupCode ? 'Signed in using a backup recovery code.' : 'Signed in with two-factor authentication.');
      navigate('/account');
    } catch {
      setError('Network error while verifying code.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      const resp = await apiFetch('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          fullName,
          email,
          password,
          accountType,
          phone,
          companyName,
          businessCategory,
        }),
      });
      const parsed = await readApiJson<{
        error?: string;
        previewVerificationToken?: string;
      }>(resp);
      if (!parsed.ok) {
        setError(parsed.error || 'Registration failed.');
        return;
      }
      await refreshAuth();
      await refreshConfig();
      if (parsed.data.previewVerificationToken) {
        setPreviewToken(parsed.data.previewVerificationToken);
        setSuccessMsg('Account created! In zero-cost preview mode (no SMTP configured), click below to verify your email address.');
      } else {
        setSuccessMsg('Account created! Check your email inbox to verify your address.');
        navigate('/account');
      }
    } catch {
      setError('Network error during registration.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleBootstrapAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      const resp = await apiFetch('/api/auth/bootstrap-admin', {
        method: 'POST',
        body: JSON.stringify({ fullName, email, password, bootstrapPasscode }),
      });
      const parsed = await readApiJson<{ error?: string }>(resp);
      if (!parsed.ok) {
        setError(parsed.error || 'Could not claim administrator account.');
        return;
      }
      await refreshAuth();
      await refreshConfig();
      notify('Initial administrator account created and signed in.');
      navigate('/admin/users');
    } catch {
      setError('Network error during setup.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setSubmitting(true);
    try {
      const resp = await apiFetch('/api/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      const parsed = await readApiJson<{ error?: string; message?: string; previewResetToken?: string }>(resp);
      if (!parsed.ok) {
        setError(parsed.error || 'Could not process request.');
        return;
      }
      setSuccessMsg(parsed.data.message || 'If an account matches that email, a reset link has been prepared.');
      if (parsed.data.previewResetToken) setPreviewToken(parsed.data.previewResetToken);
    } catch {
      setError('Network error.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      const resp = await apiFetch('/api/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ token: tokenInput, newPassword: password }),
      });
      const parsed = await readApiJson<{ error?: string; message?: string }>(resp);
      if (!parsed.ok) {
        setError(parsed.error || 'Could not reset password.');
        return;
      }
      setSuccessMsg(parsed.data.message || 'Password updated. You may now sign in.');
      await refreshAuth();
    } catch {
      setError('Network error.');
    } finally {
      setSubmitting(false);
    }
  };

  const inputCls =
    'w-full h-11 px-3.5 rounded-xl bg-[#07291F] border border-white/20 text-sm text-white placeholder:text-white/40 transition-colors duration-150 focus:outline-none focus:border-[#F28C28]';

  if (mode === 'login') {
    if (mfaChallengeToken) {
      return (
        <AuthShell
          title="Two-Factor Verification"
          subtitle="Enter the 6-digit code from your authenticator app or a single-use backup recovery code."
        >
          {error && (
            <div role="alert" className="flex items-start gap-2 p-3 rounded-lg bg-red-950/60 border border-red-800 text-xs text-red-200">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
          <form onSubmit={handleMfaSubmit} className="space-y-4">
            <div>
              <label htmlFor="mfa-code" className="block text-xs font-medium text-slate-300 mb-1.5">
                Verification Code
              </label>
              <input
                id="mfa-code"
                type="text"
                autoComplete="one-time-code"
                value={mfaCode}
                onChange={(e) => setMfaCode(e.target.value)}
                placeholder="123456 or ABCD-EF12"
                className={`${inputCls} font-mono tracking-wider text-center`}
                required
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full h-11 rounded-lg bg-[#0F5C45] hover:bg-[#0B4635] text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
            >
              {submitting ? 'Verifying…' : 'Verify & Sign In'}
            </button>
            <button
              type="button"
              onClick={() => setMfaChallengeToken(null)}
              className="w-full text-xs text-slate-400 hover:text-white cursor-pointer"
            >
              Cancel and return to sign in
            </button>
          </form>
        </AuthShell>
      );
    }

    return (
      <AuthShell
        title="Sign in to NEXUS AI"
        subtitle="Access your private tender workspace, watchlists, uploaded documents, and security settings."
      >
        {error && (
          <div role="alert" className="flex items-start gap-2 p-3 rounded-lg bg-red-950/60 border border-red-800 text-xs text-red-200 nx-alert-in">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <GoogleButton
          onResult={(ok, err) => {
            if (ok) {
              notify('Signed in with Google');
              navigate('/account');
            } else if (err && err !== 'Sign-in window closed.') {
              setError(err);
            }
          }}
        />

        <div className="relative flex items-center py-1">
          <div className="flex-1 border-t border-slate-700" />
          <span className="px-3 text-[11px] uppercase tracking-wider text-slate-400">or email</span>
          <div className="flex-1 border-t border-slate-700" />
        </div>

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label htmlFor="login-email" className="block text-xs font-medium text-slate-300 mb-1.5">Email Address</label>
            <input id="login-email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" className={inputCls} />
          </div>
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="login-password" className="text-xs font-medium text-slate-300">Password</label>
              <button type="button" onClick={() => navigate('/forgot-password')} className="text-xs text-[#F28C28] hover:underline cursor-pointer">
                Forgot password?
              </button>
            </div>
            <div className="relative">
              <input
                id="login-password"
                type={showPw ? 'text' : 'password'}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className={`${inputCls} pr-10`}
              />
              <button
                type="button"
                aria-label={showPw ? 'Hide password' : 'Show password'}
                onClick={() => setShowPw((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
              >
                {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="w-full h-11 rounded-lg bg-[#0F5C45] hover:bg-[#0B4635] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <Lock className="w-4 h-4" />
            <span>{submitting ? 'Signing in…' : 'Sign In'}</span>
          </button>
        </form>

        <div className="text-xs text-center text-slate-400 space-y-2 pt-2 border-t border-slate-700/70">
          <div>
            Don&apos;t have an account?{' '}
            <button type="button" onClick={() => navigate('/register')} className="text-[#F28C28] font-medium hover:underline cursor-pointer">
              Create an account
            </button>
          </div>
          {authConfig?.needsInitialAdmin && (
            <div className="pt-1">
              <button type="button" onClick={() => navigate('/setup-admin')} className="text-amber-300 hover:underline cursor-pointer">
                First-run setup: Claim initial administrator account
              </button>
            </div>
          )}
        </div>
      </AuthShell>
    );
  }

  if (mode === 'register') {
    return (
      <AuthShell
        title="Create your NEXUS AI account"
        subtitle="Get a private encrypted workspace for tenders, watchlists, documents, and trading research. Administrator roles are assigned strictly server-side."
      >
        {error && (
          <div role="alert" className="flex items-start gap-2 p-3 rounded-lg bg-red-950/60 border border-red-800 text-xs text-red-200">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
        {successMsg ? (
          <div className="space-y-4">
            <div className="flex items-start gap-2 p-3 rounded-lg bg-emerald-950/60 border border-emerald-800 text-xs text-emerald-200">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
            {previewToken && (
              <button
                type="button"
                onClick={() => navigate(`/verify-email?token=${encodeURIComponent(previewToken)}`)}
                className="w-full h-11 rounded-lg bg-[#0F5C45] hover:bg-[#0D625B] text-white text-sm font-semibold cursor-pointer"
              >
                Verify Email Now (Preview Mode)
              </button>
            )}
            <button
              type="button"
              onClick={() => navigate('/account')}
              className="w-full h-10 rounded-lg border border-slate-600 text-slate-200 text-xs font-medium hover:bg-white/5 cursor-pointer"
            >
              Continue to My Account
            </button>
          </div>
        ) : (
          <form onSubmit={handleRegister} className="space-y-3.5">
            <div>
              <label htmlFor="reg-name" className="block text-xs font-medium text-slate-300 mb-1">Full Name *</label>
              <input id="reg-name" required value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Aarav Sharma" className={inputCls} />
            </div>
            <div>
              <label htmlFor="reg-email" className="block text-xs font-medium text-slate-300 mb-1">Email Address *</label>
              <input id="reg-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" className={inputCls} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="reg-type" className="block text-xs font-medium text-slate-300 mb-1">Account Type</label>
                <select id="reg-type" value={accountType} onChange={(e) => setAccountType(e.target.value as 'individual_user' | 'business_supplier')} className={inputCls}>
                  <option value="individual_user">Individual User</option>
                  <option value="business_supplier">Business / Supplier</option>
                </select>
              </div>
              <div>
                <label htmlFor="reg-phone" className="block text-xs font-medium text-slate-300 mb-1">Phone (optional)</label>
                <input id="reg-phone" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 98..." className={inputCls} />
              </div>
            </div>
            {accountType === 'business_supplier' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="reg-company" className="block text-xs font-medium text-slate-300 mb-1">Company Name</label>
                  <input id="reg-company" value={companyName} onChange={(e) => setCompanyName(e.target.value)} placeholder="Acme Infra Pvt Ltd" className={inputCls} />
                </div>
                <div>
                  <label htmlFor="reg-cat" className="block text-xs font-medium text-slate-300 mb-1">Business Category</label>
                  <input id="reg-cat" value={businessCategory} onChange={(e) => setBusinessCategory(e.target.value)} placeholder="EPC / Cables" className={inputCls} />
                </div>
              </div>
            )}
            <div>
              <label htmlFor="reg-pw" className="block text-xs font-medium text-slate-300 mb-1">Password *</label>
              <input id="reg-pw" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Min 10 characters" className={inputCls} />
              <div className="mt-1.5"><PasswordStrengthMeter password={password} /></div>
            </div>
            <div>
              <label htmlFor="reg-pw2" className="block text-xs font-medium text-slate-300 mb-1">Confirm Password *</label>
              <input id="reg-pw2" type="password" required value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="Re-enter password" className={inputCls} />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full h-11 rounded-lg bg-[#0F5C45] hover:bg-[#0B4635] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <UserPlus className="w-4 h-4" />
              <span>{submitting ? 'Creating account…' : 'Create Account'}</span>
            </button>
          </form>
        )}

        <div className="text-xs text-center text-slate-400 pt-2 border-t border-slate-700/70">
          Already registered?{' '}
          <button type="button" onClick={() => navigate('/login')} className="text-[#F28C28] font-medium hover:underline cursor-pointer">
            Sign in
          </button>
        </div>
      </AuthShell>
    );
  }

  if (mode === 'bootstrap') {
    return (
      <AuthShell
        title="Claim Initial Administrator"
        subtitle="One-time setup to create the first administrator account. This route permanently locks as soon as an administrator exists."
      >
        {error && (
          <div role="alert" className="flex items-start gap-2 p-3 rounded-lg bg-red-950/60 border border-red-800 text-xs text-red-200">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
        <form onSubmit={handleBootstrapAdmin} className="space-y-3.5">
          <div>
            <label htmlFor="adm-name" className="block text-xs font-medium text-slate-300 mb-1">Administrator Name *</label>
            <input id="adm-name" required value={fullName} onChange={(e) => setFullName(e.target.value)} className={inputCls} placeholder="Rahul Varma" />
          </div>
          <div>
            <label htmlFor="adm-email" className="block text-xs font-medium text-slate-300 mb-1">Administrator Email *</label>
            <input id="adm-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} placeholder="admin@company.com" />
          </div>
          {authConfig?.adminPasscodeRequired && (
            <div>
              <label htmlFor="adm-passcode" className="block text-xs font-medium text-slate-300 mb-1">Bootstrap Passcode *</label>
              <input id="adm-passcode" type="password" required value={bootstrapPasscode} onChange={(e) => setBootstrapPasscode(e.target.value)} className={inputCls} />
            </div>
          )}
          <div>
            <label htmlFor="adm-pw" className="block text-xs font-medium text-slate-300 mb-1">Strong Password *</label>
            <input id="adm-pw" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} className={inputCls} />
            <div className="mt-1.5"><PasswordStrengthMeter password={password} /></div>
          </div>
          <div>
            <label htmlFor="adm-pw2" className="block text-xs font-medium text-slate-300 mb-1">Confirm Password *</label>
            <input id="adm-pw2" type="password" required value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className={inputCls} />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="w-full h-11 rounded-lg bg-[#0F5C45] hover:bg-[#0B4635] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>{submitting ? 'Claiming…' : 'Create Administrator Account'}</span>
          </button>
        </form>
      </AuthShell>
    );
  }

  if (mode === 'forgot') {
    return (
      <AuthShell
        title="Forgot Password"
        subtitle="Enter your registered email address to prepare a single-use password reset link valid for 30 minutes."
      >
        {error && (
          <div role="alert" className="flex items-start gap-2 p-3 rounded-lg bg-red-950/60 border border-red-800 text-xs text-red-200">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
        {successMsg && (
          <div className="space-y-3">
            <div className="flex items-start gap-2 p-3 rounded-lg bg-emerald-950/60 border border-emerald-800 text-xs text-emerald-200">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
            {previewToken && (
              <button
                type="button"
                onClick={() => navigate(`/reset-password?token=${encodeURIComponent(previewToken)}`)}
                className="w-full h-10 rounded-lg bg-[#0F5C45] text-white text-xs font-semibold cursor-pointer"
              >
                Open Password Reset (Local Preview Mode)
              </button>
            )}
          </div>
        )}
        <form onSubmit={handleForgot} className="space-y-4">
          <div>
            <label htmlFor="fp-email" className="block text-xs font-medium text-slate-300 mb-1.5">Email Address</label>
            <input id="fp-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" className={inputCls} />
          </div>
          <button type="submit" disabled={submitting} className="w-full h-11 rounded-lg bg-[#0F5C45] hover:bg-[#0B4635] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer">
            <Mail className="w-4 h-4" />
            <span>{submitting ? 'Sending…' : 'Send Reset Link'}</span>
          </button>
        </form>
        <div className="text-xs text-center text-slate-400">
          <button type="button" onClick={() => navigate('/login')} className="text-[#F28C28] hover:underline cursor-pointer">
            Back to Sign In
          </button>
        </div>
      </AuthShell>
    );
  }

  if (mode === 'reset') {
    return (
      <AuthShell
        title="Reset Your Password"
        subtitle="Choose a strong new password. All existing active sessions will be signed out automatically."
      >
        {error && (
          <div role="alert" className="flex items-start gap-2 p-3 rounded-lg bg-red-950/60 border border-red-800 text-xs text-red-200">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
        {successMsg ? (
          <div className="space-y-4">
            <div className="flex items-start gap-2 p-3 rounded-lg bg-emerald-950/60 border border-emerald-800 text-xs text-emerald-200">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
            <button type="button" onClick={() => navigate('/login')} className="w-full h-11 rounded-lg bg-[#0F5C45] text-white text-sm font-semibold cursor-pointer">
              Sign In with New Password
            </button>
          </div>
        ) : (
          <form onSubmit={handleReset} className="space-y-3.5">
            <div>
              <label htmlFor="rst-tok" className="block text-xs font-medium text-slate-300 mb-1">Reset Token</label>
              <input id="rst-tok" required value={tokenInput} onChange={(e) => setTokenInput(e.target.value)} className={`${inputCls} font-mono text-xs`} />
            </div>
            <div>
              <label htmlFor="rst-pw" className="block text-xs font-medium text-slate-300 mb-1">New Password</label>
              <input id="rst-pw" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} className={inputCls} />
              <div className="mt-1.5"><PasswordStrengthMeter password={password} /></div>
            </div>
            <div>
              <label htmlFor="rst-pw2" className="block text-xs font-medium text-slate-300 mb-1">Confirm New Password</label>
              <input id="rst-pw2" type="password" required value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className={inputCls} />
            </div>
            <button type="submit" disabled={submitting} className="w-full h-11 rounded-lg bg-[#0F5C45] hover:bg-[#0B4635] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer">
              <KeyRound className="w-4 h-4" />
              <span>{submitting ? 'Updating…' : 'Reset Password'}</span>
            </button>
          </form>
        )}
      </AuthShell>
    );
  }

  // Verify email mode
  return (
    <AuthShell
      title="Email Verification"
      subtitle="Confirming your NEXUS AI email address using a single-use cryptographic token."
    >
      {submitting && <p className="text-sm text-slate-300">Verifying your email link…</p>}
      {error && (
        <div role="alert" className="flex items-start gap-2 p-3 rounded-lg bg-red-950/60 border border-red-800 text-xs text-red-200">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}
      {successMsg && (
        <div className="flex items-start gap-2 p-3 rounded-lg bg-emerald-950/60 border border-emerald-800 text-xs text-emerald-200">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{successMsg}</span>
        </div>
      )}
      <button type="button" onClick={() => navigate('/account')} className="w-full h-11 rounded-lg bg-[#0F5C45] hover:bg-[#0B4635] text-white text-sm font-semibold cursor-pointer">
        Go to My Account
      </button>
    </AuthShell>
  );
}
