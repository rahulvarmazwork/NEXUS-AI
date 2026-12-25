import React, { useCallback, useEffect, useState } from 'react';
import { ShieldCheck, Trash2, Users } from 'lucide-react';
import { ROLE_LABELS, apiFetch, type AppRole, type AuthUser } from '../../context/AuthContext';
import { useNexus } from '../../context/NexusContext';
import { PageHeader } from '../../components/common/Primitives';

const ROLE_OPTIONS: AppRole[] = [
  'visitor',
  'individual_user',
  'business_supplier',
  'analyst',
  'reviewer',
  'administrator',
];

interface DeletionReqRow {
  id: string;
  user_id: string;
  email: string;
  full_name: string;
  role: string;
  reason: string;
  status: string;
  requested_at: string;
}

interface AuthAuditRow {
  id: string;
  action: string;
  actorUserId: string | null;
  targetUserId: string | null;
  metadata: Record<string, unknown>;
  ipAddress: string;
  createdAt: string;
}

export function AdminUsersPage() {
  const { notify } = useNexus();
  const [users, setUsers] = useState<AuthUser[]>([]);
  const [delReqs, setDelReqs] = useState<DeletionReqRow[]>([]);
  const [audit, setAudit] = useState<AuthAuditRow[]>([]);
  const [error, setError] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setError(null);
    const [uRes, dRes, aRes] = await Promise.all([
      apiFetch('/api/admin/users'),
      apiFetch('/api/admin/deletion-requests'),
      apiFetch('/api/admin/auth-audit'),
    ]);
    if (!uRes.ok) {
      setError('Administrator permissions required on the server to view user management.');
      return;
    }
    setUsers(((await uRes.json()) as { users: AuthUser[] }).users || []);
    if (dRes.ok) setDelReqs(((await dRes.json()) as { requests: DeletionReqRow[] }).requests || []);
    if (aRes.ok) setAudit(((await aRes.json()) as { logs: AuthAuditRow[] }).logs || []);
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const changeRole = async (userId: string, role: AppRole) => {
    const resp = await apiFetch(`/api/admin/users/${userId}/role`, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    });
    const data = (await resp.json()) as { user?: AuthUser; error?: string };
    if (!resp.ok) {
      setError(data.error || 'Could not update role.');
      return;
    }
    notify(`Updated role to ${ROLE_LABELS[role]}`);
    await loadAll();
  };

  const toggleVerify = async (userId: string, verified: boolean) => {
    const resp = await apiFetch(`/api/admin/users/${userId}/verify`, {
      method: 'PATCH',
      body: JSON.stringify({ verified }),
    });
    if (resp.ok) await loadAll();
  };

  const handleDelAction = async (id: string, action: 'approve' | 'cancel') => {
    const resp = await apiFetch(`/api/admin/deletion-requests/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ action }),
    });
    const data = (await resp.json()) as { error?: string };
    if (!resp.ok) {
      setError(data.error || 'Could not process deletion request.');
      return;
    }
    notify(action === 'approve' ? 'Account deleted' : 'Deletion request cancelled');
    await loadAll();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Administration · Server-Side RBAC"
        title="Users, Roles & Account Security"
        description="Assign server-enforced roles, verify user accounts, process deletion requests, and inspect the authentication audit log."
      />

      {error && (
        <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#B91C1C]">
          {error}
        </div>
      )}

      <section className="bg-white border border-[#E3EAE6] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E3EAE6] flex items-center gap-2">
          <Users className="w-4 h-4 text-[#0F5C45]" />
          <h2 className="text-base font-semibold text-[#14213D]">Registered Accounts ({users.length})</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-[#E3EAE6] text-left text-slate-500">
                <th className="py-2.5 px-4">User</th>
                <th className="py-2.5 px-3">Role (Server-Enforced)</th>
                <th className="py-2.5 px-3">Email Verified</th>
                <th className="py-2.5 px-3">MFA</th>
                <th className="py-2.5 px-4">Created</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E3EAE6]">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="py-2.5 px-4">
                    <div className="font-semibold text-[#14213D]">{u.fullName}</div>
                    <div className="font-mono text-slate-500 text-[11px]">{u.email}</div>
                  </td>
                  <td className="py-2.5 px-3">
                    <select
                      aria-label={`Role for ${u.email}`}
                      value={u.role}
                      onChange={(e) => void changeRole(u.id, e.target.value as AppRole)}
                      className="h-8 px-2 bg-[#F5F7F6] border border-[#E3EAE6] rounded-lg text-xs font-medium"
                    >
                      {ROLE_OPTIONS.map((r) => (
                        <option key={r} value={r}>{ROLE_LABELS[r]}</option>
                      ))}
                    </select>
                  </td>
                  <td className="py-2.5 px-3">
                    <button
                      type="button"
                      onClick={() => void toggleVerify(u.id, !u.emailVerified)}
                      className={`text-xs font-semibold cursor-pointer ${u.emailVerified ? 'text-[#0F5C45]' : 'text-[#B45309]'}`}
                    >
                      {u.emailVerified ? 'Verified' : 'Mark verified'}
                    </button>
                  </td>
                  <td className="py-2.5 px-3 font-medium text-slate-600">{u.mfaEnabled ? 'On' : 'Off'}</td>
                  <td className="py-2.5 px-4 font-mono tabular-nums text-slate-500 whitespace-nowrap">{u.createdAt.slice(0, 10)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {delReqs.some((r) => r.status === 'pending') && (
        <section className="bg-white border border-amber-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-amber-100 flex items-center gap-2">
            <Trash2 className="w-4 h-4 text-[#B45309]" />
            <h2 className="text-base font-semibold text-[#14213D]">Pending Account Deletion Requests</h2>
          </div>
          <div className="divide-y divide-[#E3EAE6] text-xs">
            {delReqs.filter((r) => r.status === 'pending').map((r) => (
              <div key={r.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="font-semibold text-[#14213D]">{r.full_name} ({r.email})</div>
                  <div className="text-slate-600 mt-0.5">{r.reason || 'No reason provided'}</div>
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={() => void handleDelAction(r.id, 'cancel')} className="h-8 px-3 rounded-lg border border-[#E3EAE6] text-slate-700 font-medium cursor-pointer">Cancel</button>
                  <button type="button" onClick={() => void handleDelAction(r.id, 'approve')} className="h-8 px-3 rounded-lg bg-[#B91C1C] text-white font-semibold cursor-pointer">Delete Account</button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="bg-white border border-[#E3EAE6] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E3EAE6] flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[#0F5C45]" />
          <h2 className="text-base font-semibold text-[#14213D]">Authentication Audit Log</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-[#E3EAE6] text-left text-slate-500">
                <th className="py-2 px-4">Timestamp</th>
                <th className="py-2 px-3">Action</th>
                <th className="py-2 px-3">Actor / Target</th>
                <th className="py-2 px-4">IP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E3EAE6]">
              {audit.map((a) => (
                <tr key={a.id}>
                  <td className="py-2 px-4 font-mono tabular-nums text-slate-500 whitespace-nowrap">{a.createdAt.slice(0, 16).replace('T', ' ')}</td>
                  <td className="py-2 px-3 font-mono font-semibold text-[#14213D]">{a.action}</td>
                  <td className="py-2 px-3 font-mono text-[11px] text-slate-600">{a.actorUserId || '—'} → {a.targetUserId || '—'}</td>
                  <td className="py-2 px-4 font-mono text-slate-500">{a.ipAddress}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
