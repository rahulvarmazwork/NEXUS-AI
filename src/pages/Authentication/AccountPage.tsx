import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Bell,
  Camera,
  CheckCircle2,
  KeyRound,
  Link2,
  LogOut,
  ShieldCheck,
  Smartphone,
  Trash2,
  User,
} from 'lucide-react';
import { ROLE_LABELS, apiFetch, useAuth } from '../../context/AuthContext';
import { useNexus } from '../../context/NexusContext';
import { PageHeader } from '../../components/common/Primitives';

interface SessionRow {
  id: string;
  deviceLabel: string;
  ipAddress: string;
  createdAt: string;
  lastSeenAt: string;
  expiresAt: string;
  isSuspicious: boolean;
  isCurrent: boolean;
}

interface LoginEventRow {
  id: string;
  eventType: string;
  success: boolean;
  ipAddress: string;
  deviceLabel: string;
  reason: string;
  suspicious: boolean;
  createdAt: string;
}

type AccountTab = 'profile' | 'security' | 'connected' | 'notifications' | 'delete';

export function AccountPage() {
  const {
    user,
    authConfig,
    connectedProviders,
    suspiciousEvents7d,
    refreshAuth,
    setUserDirect,
    logout,
    logoutAll,
    openGoogleOAuthPopup,
  } = useAuth();
  const { navigate, notify } = useNexus();

  const [tab, setTab] = useState<AccountTab>('profile');
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [companyName, setCompanyName] = useState(user?.companyName || '');
  const [businessCategory, setBusinessCategory] = useState(user?.businessCategory || '');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [mfaSetup, setMfaSetup] = useState<{ secret: string; qrCodeDataUrl: string; backupCodes: string[] } | null>(null);
  const [mfaVerifyCode, setMfaVerifyCode] = useState('');
  const [disableMfaPw, setDisableMfaPw] = useState('');
  const [disableMfaCode, setDisableMfaCode] = useState('');

  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [loginEvents, setLoginEvents] = useState<LoginEventRow[]>([]);

  const [notifPrefs, setNotifPrefs] = useState({
    emailAlerts: true,
    tenderDeadlines: true,
    securityAlerts: true,
    marketDigest: false,
  });

  const [deleteReason, setDeleteReason] = useState('');
  const [verifyPreviewToken, setVerifyPreviewToken] = useState<string | null>(null);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    setFullName(user.fullName);
    setPhone(user.phone);
    setCompanyName(user.companyName);
    setBusinessCategory(user.businessCategory);
  }, [user]);

  const loadSecurityData = useCallback(async () => {
    const [sResp, hResp] = await Promise.all([
      apiFetch('/api/account/sessions'),
      apiFetch('/api/account/login-history'),
    ]);
    if (sResp.ok) {
      const sj = (await sResp.json()) as { sessions: SessionRow[] };
      setSessions(sj.sessions || []);
    }
    if (hResp.ok) {
      const hj = (await hResp.json()) as { events: LoginEventRow[] };
      setLoginEvents(hj.events || []);
    }
  }, []);

  const loadNotifPrefs = useCallback(async () => {
    const resp = await apiFetch('/api/workspace');
    if (resp.ok) {
      const data = (await resp.json()) as { workspace?: { notificationPrefs?: typeof notifPrefs } };
      if (data.workspace?.notificationPrefs) setNotifPrefs(data.workspace.notificationPrefs);
    }
  }, []);

  useEffect(() => {
    if (tab === 'security') void loadSecurityData();
    if (tab === 'notifications') void loadNotifPrefs();
  }, [tab, loadSecurityData, loadNotifPrefs]);

  if (!user) return null;

  const clearFeedback = () => {
    setError(null);
    setInfo(null);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    clearFeedback();
    setBusy(true);
    try {
      const resp = await apiFetch('/api/account/profile', {
        method: 'PUT',
        body: JSON.stringify({ fullName, phone, companyName, businessCategory }),
      });
      const data = (await resp.json()) as { user?: typeof user; error?: string };
      if (!resp.ok || !data.user) {
        setError(data.error || 'Could not save profile.');
        return;
      }
      setUserDirect(data.user);
      setInfo('Profile updated successfully.');
      notify('Profile saved');
    } finally {
      setBusy(false);
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    clearFeedback();
    if (file.size > 2 * 1024 * 1024) {
      setError('Profile photo must be 2 MB or smaller.');
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      const b64 = typeof reader.result === 'string' ? reader.result : '';
      setBusy(true);
      try {
        const resp = await apiFetch('/api/account/photo', {
          method: 'POST',
          body: JSON.stringify({ imageBase64: b64 }),
        });
        const data = (await resp.json()) as { user?: typeof user; error?: string };
        if (!resp.ok || !data.user) {
          setError(data.error || 'Photo upload failed.');
          return;
        }
        setUserDirect(data.user);
        setInfo('Profile photo updated.');
      } finally {
        setBusy(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRemovePhoto = async () => {
    clearFeedback();
    const resp = await apiFetch('/api/account/photo', { method: 'DELETE' });
    if (resp.ok) {
      const data = (await resp.json()) as { user?: typeof user };
      if (data.user) setUserDirect(data.user);
      setInfo('Profile photo removed.');
    }
  };

  const handleResendVerification = async () => {
    clearFeedback();
    const resp = await apiFetch('/api/auth/resend-verification', { method: 'POST' });
    const data = (await resp.json()) as { error?: string; previewVerificationToken?: string; message?: string };
    if (!resp.ok) {
      setError(data.error || 'Could not resend verification link.');
      return;
    }
    if (data.previewVerificationToken) {
      setVerifyPreviewToken(data.previewVerificationToken);
      setInfo('Zero-cost preview mode: click "Verify Email Now" below to complete verification.');
    } else {
      setInfo(data.message || 'Verification email sent.');
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    clearFeedback();
    if (newPassword !== confirmPassword) {
      setError('New passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      const resp = await apiFetch('/api/account/password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = (await resp.json()) as { error?: string; message?: string };
      if (!resp.ok) {
        setError(data.error || 'Password update failed.');
        return;
      }
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setInfo(data.message || 'Password updated.');
      await refreshAuth();
      await loadSecurityData();
    } finally {
      setBusy(false);
    }
  };

  const handleMfaSetup = async () => {
    clearFeedback();
    const resp = await apiFetch('/api/account/mfa/setup', { method: 'POST' });
    if (resp.ok) {
      setMfaSetup(await resp.json());
    } else {
      setError('Could not initiate MFA setup.');
    }
  };

  const handleMfaEnable = async (e: React.FormEvent) => {
    e.preventDefault();
    clearFeedback();
    const resp = await apiFetch('/api/account/mfa/enable', {
      method: 'POST',
      body: JSON.stringify({ code: mfaVerifyCode }),
    });
    const data = (await resp.json()) as { user?: typeof user; error?: string };
    if (!resp.ok || !data.user) {
      setError(data.error || 'Invalid verification code.');
      return;
    }
    setUserDirect(data.user);
    setMfaSetup(null);
    setMfaVerifyCode('');
    setInfo('Two-factor authentication is now enabled.');
  };

  const handleMfaDisable = async (e: React.FormEvent) => {
    e.preventDefault();
    clearFeedback();
    const resp = await apiFetch('/api/account/mfa/disable', {
      method: 'POST',
      body: JSON.stringify({ password: disableMfaPw, code: disableMfaCode }),
    });
    const data = (await resp.json()) as { user?: typeof user; error?: string };
    if (!resp.ok || !data.user) {
      setError(data.error || 'Could not disable MFA.');
      return;
    }
    setUserDirect(data.user);
    setDisableMfaPw('');
    setDisableMfaCode('');
    setInfo('Two-factor authentication has been disabled.');
  };

  const handleRevokeSession = async (id: string) => {
    const resp = await apiFetch(`/api/account/sessions/${id}`, { method: 'DELETE' });
    if (resp.ok) {
      await refreshAuth();
      await loadSecurityData();
      setInfo('Session revoked.');
    }
  };

  const handleSaveNotifPrefs = async () => {
    clearFeedback();
    const resp = await apiFetch('/api/workspace', {
      method: 'PUT',
      body: JSON.stringify({ notificationPrefs: notifPrefs }),
    });
    if (resp.ok) setInfo('Notification preferences saved to your private workspace.');
    else setError('Failed to save preferences.');
  };

  const handleDeletionRequest = async (action: 'request' | 'cancel') => {
    clearFeedback();
    const resp = await apiFetch('/api/account/delete-request', {
      method: 'POST',
      body: JSON.stringify({ action, reason: deleteReason }),
    });
    const data = (await resp.json()) as { user?: typeof user; error?: string };
    if (!resp.ok || !data.user) {
      setError(data.error || 'Request failed.');
      return;
    }
    setUserDirect(data.user);
    setDeleteReason('');
    setInfo(action === 'request' ? 'Account deletion request submitted for review.' : 'Account deletion request cancelled.');
  };

  const googleConnected = connectedProviders.find((p) => p.provider === 'google');

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Account & Security"
        title="My Account"
        description="Manage your profile, password, two-factor authentication, connected Google account, active sessions, and private notifications."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => navigate('/workspace')}
              className="h-9 px-3 rounded-lg bg-[#0F5C45] text-white text-xs font-medium cursor-pointer"
            >
              My Workspace
            </button>
            <button
              type="button"
              onClick={async () => {
                await logout();
                notify('Signed out');
                navigate('/dashboard');
              }}
              className="h-9 px-3 rounded-lg border border-[#E3EAE6] bg-white text-xs font-medium text-[#14213D] hover:bg-slate-50 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        }
      />

      {suspiciousEvents7d > 0 && (
        <div role="status" className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-950">
          <div className="flex items-center gap-2 font-medium">
            <AlertTriangle className="w-4 h-4 text-[#B45309] shrink-0" />
            <span>{suspiciousEvents7d} unusual sign-in event(s) detected in the past 7 days.</span>
          </div>
          <button type="button" onClick={() => setTab('security')} className="text-[#B45309] font-semibold underline cursor-pointer">
            Review Security Log
          </button>
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-[#E3EAE6] pb-2">
        {([
          ['profile', 'Profile', User],
          ['security', 'Security & MFA', ShieldCheck],
          ['connected', 'Connected Accounts', Link2],
          ['notifications', 'Notifications', Bell],
          ['delete', 'Delete Account', Trash2],
        ] as Array<[AccountTab, string, React.ComponentType<{ className?: string }>]>).map(([key, label, Icon]) => (
          <button
            key={key}
            type="button"
            onClick={() => {
              clearFeedback();
              setTab(key);
            }}
            className={`h-9 px-3.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              tab === key
                ? 'bg-[#14213D] text-white'
                : 'bg-white border border-[#E3EAE6] text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {error && (
        <div role="alert" className="flex items-center gap-2 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#B91C1C]">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {info && (
        <div role="status" className="flex items-center gap-2 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-[#0F5C45]">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{info}</span>
        </div>
      )}

      {/* PROFILE TAB */}
      {tab === 'profile' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <section className="lg:col-span-4 bg-white border border-[#E3EAE6] rounded-xl p-5 space-y-4 text-center">
            <div className="relative w-24 h-24 mx-auto">
              {user.photoUrl ? (
                <img src={user.photoUrl} alt={user.fullName} className="w-24 h-24 rounded-full object-cover border border-[#E3EAE6]" />
              ) : (
                <div className="w-24 h-24 rounded-full bg-[#14213D] text-white flex items-center justify-center font-display text-2xl font-bold">
                  {user.fullName.slice(0, 2).toUpperCase()}
                </div>
              )}
              <label className="absolute bottom-0 right-0 w-8 h-8 rounded-full bg-[#0F5C45] text-white flex items-center justify-center cursor-pointer shadow hover:bg-[#0B4635]" title="Upload profile photo">
                <Camera className="w-4 h-4" />
                <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handlePhotoUpload} className="hidden" />
              </label>
            </div>
            <div>
              <div className="font-display text-lg font-bold text-[#14213D]">{user.fullName}</div>
              <div className="text-xs text-slate-500 font-mono">{user.email}</div>
            </div>
            <dl className="divide-y divide-[#E3EAE6] text-xs text-left pt-2">
              <div className="py-2 flex justify-between gap-2">
                <dt className="text-slate-500">Server Role</dt>
                <dd className="font-semibold text-[#14213D]">{ROLE_LABELS[user.role]}</dd>
              </div>
              <div className="py-2 flex justify-between gap-2">
                <dt className="text-slate-500">Email Status</dt>
                <dd className={user.emailVerified ? 'font-semibold text-[#0F5C45]' : 'font-semibold text-[#B45309]'}>
                  {user.emailVerified ? 'Verified' : 'Pending verification'}
                </dd>
              </div>
              <div className="py-2 flex justify-between gap-2">
                <dt className="text-slate-500">Member Since</dt>
                <dd className="font-mono tabular-nums text-[#14213D]">{user.createdAt.slice(0, 10)}</dd>
              </div>
              <div className="py-2 flex justify-between gap-2">
                <dt className="text-slate-500">Two-Factor MFA</dt>
                <dd className={user.mfaEnabled ? 'font-semibold text-[#0F5C45]' : 'text-slate-600'}>
                  {user.mfaEnabled ? 'Enabled' : 'Off'}
                </dd>
              </div>
            </dl>
            {user.photoUrl && (
              <button type="button" onClick={handleRemovePhoto} className="text-xs text-slate-500 hover:text-[#B91C1C] cursor-pointer">
                Remove photo
              </button>
            )}
            {!user.emailVerified && (
              <div className="pt-2 space-y-2">
                <button type="button" onClick={handleResendVerification} className="w-full h-9 rounded-lg border border-amber-300 bg-amber-50 text-xs font-medium text-[#B45309] cursor-pointer">
                  Verify Email Address
                </button>
                {verifyPreviewToken && (
                  <button type="button" onClick={() => navigate(`/verify-email?token=${encodeURIComponent(verifyPreviewToken)}`)} className="w-full h-9 rounded-lg bg-[#0F5C45] text-white text-xs font-medium cursor-pointer">
                    Verify Email Now (Preview Mode)
                  </button>
                )}
              </div>
            )}
          </section>

          <form onSubmit={handleSaveProfile} className="lg:col-span-8 bg-white border border-[#E3EAE6] rounded-xl p-5 space-y-4">
            <h2 className="text-base font-semibold text-[#14213D]">Edit Profile</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label htmlFor="acc-name" className="text-slate-600 font-medium block mb-1">Full Name *</label>
                <input id="acc-name" required value={fullName} onChange={(e) => setFullName(e.target.value)} className="w-full h-10 px-3 bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg" />
              </div>
              <div>
                <label htmlFor="acc-email" className="text-slate-600 font-medium block mb-1">Email Address (read-only)</label>
                <input id="acc-email" disabled value={user.email} className="w-full h-10 px-3 bg-slate-100 border border-[#E3EAE6] rounded-lg text-slate-500 font-mono" />
              </div>
              <div>
                <label htmlFor="acc-phone" className="text-slate-600 font-medium block mb-1">Phone Number (optional)</label>
                <input id="acc-phone" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 98..." className="w-full h-10 px-3 bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg" />
              </div>
              <div>
                <label htmlFor="acc-company" className="text-slate-600 font-medium block mb-1">Company Name (optional)</label>
                <input id="acc-company" value={companyName} onChange={(e) => setCompanyName(e.target.value)} placeholder="Your organisation" className="w-full h-10 px-3 bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg" />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="acc-cat" className="text-slate-600 font-medium block mb-1">Business Category (optional)</label>
                <input id="acc-cat" value={businessCategory} onChange={(e) => setBusinessCategory(e.target.value)} placeholder="Infrastructure, EPC, Electrical Supply, Research…" className="w-full h-10 px-3 bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg" />
              </div>
            </div>
            <p className="text-[11px] text-slate-500">Roles and verification flags are enforced exclusively by the server and cannot be modified from your profile form.</p>
            <button type="submit" disabled={busy} className="h-10 px-5 rounded-lg bg-[#0F5C45] hover:bg-[#0B4635] text-white text-xs font-semibold cursor-pointer disabled:opacity-60">
              {busy ? 'Saving…' : 'Save Changes'}
            </button>
          </form>
        </div>
      )}

      {/* SECURITY & MFA TAB */}
      {tab === 'security' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Password Change */}
            <form onSubmit={handleChangePassword} className="bg-white border border-[#E3EAE6] rounded-xl p-5 space-y-3.5 text-xs">
              <h2 className="text-base font-semibold text-[#14213D] flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-[#0F5C45]" />
                <span>{user.hasPassword ? 'Change Password' : 'Set Account Password'}</span>
              </h2>
              {user.hasPassword && (
                <div>
                  <label htmlFor="cp-old" className="text-slate-600 font-medium block mb-1">Current Password</label>
                  <input id="cp-old" type="password" required value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} className="w-full h-10 px-3 bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg" />
                </div>
              )}
              <div>
                <label htmlFor="cp-new" className="text-slate-600 font-medium block mb-1">New Password (min 10 chars, upper/lower/number)</label>
                <input id="cp-new" type="password" required value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="w-full h-10 px-3 bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg" />
              </div>
              <div>
                <label htmlFor="cp-new2" className="text-slate-600 font-medium block mb-1">Confirm New Password</label>
                <input id="cp-new2" type="password" required value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className="w-full h-10 px-3 bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg" />
              </div>
              <button type="submit" disabled={busy} className="h-10 px-4 rounded-lg bg-[#14213D] text-white font-semibold cursor-pointer">
                Update Password
              </button>
            </form>

            {/* MFA / Two-Factor Auth */}
            <section className="bg-white border border-[#E3EAE6] rounded-xl p-5 space-y-3.5 text-xs">
              <h2 className="text-base font-semibold text-[#14213D] flex items-center gap-2">
                <Smartphone className="w-4 h-4 text-[#0F5C45]" />
                <span>Two-Factor Authentication (TOTP MFA)</span>
              </h2>

              {!user.mfaEnabled && !mfaSetup && (
                <div className="space-y-3">
                  <p className="text-slate-600 leading-relaxed">
                    Add an extra layer of protection using any free authenticator app (Google Authenticator, Authy, Microsoft Authenticator, or Bitwarden).
                  </p>
                  <button type="button" onClick={handleMfaSetup} className="h-10 px-4 rounded-lg bg-[#0F5C45] text-white font-semibold cursor-pointer">
                    Set Up Authenticator App
                  </button>
                </div>
              )}

              {!user.mfaEnabled && mfaSetup && (
                <form onSubmit={handleMfaEnable} className="space-y-3">
                  <div className="flex flex-col sm:flex-row gap-4 items-start">
                    <img src={mfaSetup.qrCodeDataUrl} alt="MFA QR Code" className="w-36 h-36 border border-[#E3EAE6] rounded-lg p-1 bg-white shrink-0" />
                    <div className="space-y-2 min-w-0">
                      <p className="text-slate-600">Scan this QR code in your authenticator app or enter the manual secret:</p>
                      <code className="block px-2 py-1.5 rounded bg-slate-100 font-mono text-[11px] break-all">{mfaSetup.secret}</code>
                      <div className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 p-2 rounded">
                        <strong>Save these backup codes now:</strong>
                        <div className="grid grid-cols-2 gap-x-2 mt-1 font-mono">{mfaSetup.backupCodes.map((c) => <span key={c}>{c}</span>)}</div>
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <input value={mfaVerifyCode} onChange={(e) => setMfaVerifyCode(e.target.value)} placeholder="6-digit code" className="flex-1 min-w-[140px] h-10 px-3 font-mono bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg" required />
                    <button type="submit" className="h-10 px-4 rounded-lg bg-[#0F5C45] text-white font-semibold cursor-pointer">Confirm &amp; Enable</button>
                  </div>
                </form>
              )}

              {user.mfaEnabled && (
                <form onSubmit={handleMfaDisable} className="space-y-3">
                  <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-[#0F5C45] font-medium">
                    Two-factor authentication is active on your account.
                  </div>
                  {user.hasPassword && (
                    <input type="password" value={disableMfaPw} onChange={(e) => setDisableMfaPw(e.target.value)} placeholder="Current password" required className="w-full h-10 px-3 bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg" />
                  )}
                  <input value={disableMfaCode} onChange={(e) => setDisableMfaCode(e.target.value)} placeholder="6-digit code or backup code" required className="w-full h-10 px-3 font-mono bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg" />
                  <button type="submit" className="h-10 px-4 rounded-lg border border-red-300 bg-red-50 text-[#B91C1C] font-semibold cursor-pointer">
                    Disable MFA
                  </button>
                </form>
              )}
            </section>
          </div>

          {/* Active Sessions */}
          <section className="bg-white border border-[#E3EAE6] rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E3EAE6] flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-[#14213D]">Active Sessions</h2>
                <p className="text-xs text-slate-500">Devices currently signed into your account</p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await logoutAll();
                  notify('Signed out from all devices');
                  navigate('/login');
                }}
                className="h-9 px-3 rounded-lg border border-red-300 bg-red-50 text-xs font-semibold text-[#B91C1C] cursor-pointer"
              >
                Logout All Devices
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-[#E3EAE6] text-left text-slate-500">
                    <th className="py-2.5 px-4">Device</th>
                    <th className="py-2.5 px-3">IP Address</th>
                    <th className="py-2.5 px-3">Last Active</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E3EAE6]">
                  {sessions.map((s) => (
                    <tr key={s.id}>
                      <td className="py-2.5 px-4 font-medium text-[#14213D] whitespace-nowrap">
                        {s.deviceLabel} {s.isCurrent && <span className="text-[#0F5C45] font-semibold">(This device)</span>}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-600 whitespace-nowrap">{s.ipAddress}</td>
                      <td className="py-2.5 px-3 font-mono tabular-nums text-slate-500 whitespace-nowrap">{s.lastSeenAt.slice(0, 16).replace('T', ' ')}</td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        {s.isSuspicious ? <span className="text-[#B45309] font-semibold">Unusual login</span> : <span className="text-[#0F5C45]">Normal</span>}
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <button type="button" onClick={() => handleRevokeSession(s.id)} className="text-[#B91C1C] font-medium hover:underline cursor-pointer">
                          Revoke
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Login History */}
          <section className="bg-white border border-[#E3EAE6] rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E3EAE6]">
              <h2 className="text-base font-semibold text-[#14213D]">Login History &amp; Suspicious Alerts</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-[#E3EAE6] text-left text-slate-500">
                    <th className="py-2.5 px-4">Timestamp</th>
                    <th className="py-2.5 px-3">Event</th>
                    <th className="py-2.5 px-3">Device / IP</th>
                    <th className="py-2.5 px-3">Outcome</th>
                    <th className="py-2.5 px-4">Security Note</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E3EAE6]">
                  {loginEvents.map((ev) => (
                    <tr key={ev.id} className={ev.suspicious ? 'bg-amber-50/40' : ''}>
                      <td className="py-2.5 px-4 font-mono tabular-nums text-slate-500 whitespace-nowrap">{ev.createdAt.slice(0, 16).replace('T', ' ')}</td>
                      <td className="py-2.5 px-3 font-medium text-[#14213D] whitespace-nowrap">{ev.eventType.replace(/_/g, ' ')}</td>
                      <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">{ev.deviceLabel} · <span className="font-mono">{ev.ipAddress}</span></td>
                      <td className={`py-2.5 px-3 font-semibold whitespace-nowrap ${ev.success ? 'text-[#0F5C45]' : 'text-[#B91C1C]'}`}>
                        {ev.success ? 'Success' : 'Failed'}
                      </td>
                      <td className="py-2.5 px-4 text-slate-600">{ev.suspicious && <span className="text-[#B45309] font-semibold">[Alert] </span>}{ev.reason || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* CONNECTED ACCOUNTS TAB */}
      {tab === 'connected' && (googleConnected || authConfig?.googleConfigured !== false) && (
        <section className="bg-white border border-[#E3EAE6] rounded-xl p-5 space-y-4 text-xs">
          <h2 className="text-base font-semibold text-[#14213D]">Connected Google Account</h2>
          <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-xl bg-[#F5F7F6] border border-[#E3EAE6]">
            <div>
              <div className="text-sm font-semibold text-[#14213D]">Google OAuth 2.0</div>
              <div className="text-slate-600 mt-0.5">
                {googleConnected ? `Connected as ${googleConnected.provider_email}` : 'Not connected yet'}
              </div>
            </div>
            {googleConnected ? (
              <button
                type="button"
                onClick={async () => {
                  clearFeedback();
                  const resp = await apiFetch('/api/account/oauth/google', { method: 'DELETE' });
                  const data = (await resp.json()) as { error?: string };
                  if (!resp.ok) setError(data.error || 'Could not disconnect Google.');
                  else {
                    await refreshAuth();
                    setInfo('Google account disconnected.');
                  }
                }}
                className="h-9 px-4 rounded-lg border border-red-300 bg-white text-[#B91C1C] font-semibold cursor-pointer"
              >
                Disconnect
              </button>
            ) : (
              <button
                type="button"
                onClick={async () => {
                  clearFeedback();
                  const res = await openGoogleOAuthPopup('link');
                  if (res.ok) setInfo('Google account connected successfully.');
                  else if (res.error && res.error !== 'Sign-in window closed.') setError(res.error);
                }}
                className="h-9 px-4 rounded-lg bg-[#0F5C45] text-white font-semibold cursor-pointer"
              >
                Connect Google Account
              </button>
            )}
          </div>
          {authConfig && (
            <div className="p-3.5 rounded-lg bg-slate-50 border border-[#E3EAE6] text-[11px] text-slate-600 space-y-1">
              <div><strong>Redirect URI to register in Google Cloud Console:</strong></div>
              <code className="block font-mono text-[#14213D] break-all">{window.location.origin}/auth/callback</code>
            </div>
          )}
        </section>
      )}

      {/* NOTIFICATIONS TAB */}
      {tab === 'notifications' && (
        <section className="bg-white border border-[#E3EAE6] rounded-xl p-5 space-y-4 text-xs">
          <h2 className="text-base font-semibold text-[#14213D]">Notification Preferences</h2>
          <div className="space-y-3">
            {([
              ['emailAlerts', 'Email alerts for saved opportunities & updates'],
              ['tenderDeadlines', 'Tender closing deadline reminders'],
              ['securityAlerts', 'Suspicious sign-in & security event alerts'],
              ['marketDigest', 'Periodic market & watchlist research digest'],
            ] as Array<[keyof typeof notifPrefs, string]>).map(([key, label]) => (
              <label key={key} className="flex items-center justify-between gap-4 p-3 rounded-lg border border-[#E3EAE6] cursor-pointer">
                <span className="text-slate-700 font-medium">{label}</span>
                <input
                  type="checkbox"
                  checked={notifPrefs[key]}
                  onChange={(e) => setNotifPrefs((p) => ({ ...p, [key]: e.target.checked }))}
                  className="w-4 h-4 accent-[#0F5C45]"
                />
              </label>
            ))}
          </div>
          <button type="button" onClick={handleSaveNotifPrefs} className="h-10 px-5 rounded-lg bg-[#0F5C45] text-white font-semibold cursor-pointer">
            Save Preferences
          </button>
        </section>
      )}

      {/* DELETE ACCOUNT TAB */}
      {tab === 'delete' && (
        <section className="bg-white border border-red-200 rounded-xl p-5 space-y-4 text-xs">
          <h2 className="text-base font-semibold text-[#B91C1C]">Request Account Deletion</h2>
          {user.deletionRequestedAt ? (
            <div className="space-y-3">
              <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-950">
                A deletion request submitted on <strong>{user.deletionRequestedAt.slice(0, 10)}</strong> is currently pending administrator review.
              </div>
              <button type="button" onClick={() => handleDeletionRequest('cancel')} className="h-10 px-4 rounded-lg bg-[#14213D] text-white font-semibold cursor-pointer">
                Cancel Deletion Request
              </button>
            </div>
          ) : (
            <div className="space-y-3 max-w-lg">
              <p className="text-slate-600 leading-relaxed">
                Submitting a deletion request flags your account and all private workspace items, uploaded documents, and active sessions for permanent removal by an administrator.
              </p>
              <div>
                <label htmlFor="del-reason" className="text-slate-600 font-medium block mb-1">Reason (optional)</label>
                <textarea id="del-reason" rows={3} value={deleteReason} onChange={(e) => setDeleteReason(e.target.value)} className="w-full p-3 bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg" placeholder="Let us know why you are leaving..." />
              </div>
              <button type="button" onClick={() => handleDeletionRequest('request')} className="h-10 px-4 rounded-lg bg-[#B91C1C] text-white font-semibold cursor-pointer">
                Submit Deletion Request
              </button>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
