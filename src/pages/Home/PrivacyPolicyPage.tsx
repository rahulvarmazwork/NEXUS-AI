import React from 'react';
import { ArrowLeft, Cookie, Lock, ShieldCheck, Database } from 'lucide-react';
import { useNexus } from '../../context/NexusContext';

const SECTIONS = [
  {
    icon: Cookie,
    title: 'Essential Cookies',
    body: 'NEXUS AI uses strictly necessary HttpOnly session cookies to keep you signed in securely, protect forms against cross-site request forgery, and maintain your active workspace state across page reloads.',
  },
  {
    icon: Database,
    title: 'Local Preferences & Storage',
    body: 'We store lightweight browser preferences locally (such as sidebar state, cookie notice acknowledgment, and workspace filters) so the interface remembers your choices without requiring third-party trackers.',
  },
  {
    icon: ShieldCheck,
    title: 'No Third-Party Ad Trackers',
    body: 'NEXUS AI does not load paid advertising networks, cross-site tracking pixels, or data-broker scripts. Usage insights remain strictly focused on keeping the platform reliable and improving your workflow.',
  },
  {
    icon: Lock,
    title: 'Account & Workspace Privacy',
    body: 'Saved tenders, followed companies, uploaded documents, watchlists, and research notes are scoped privately to your account. You can update your profile, manage sessions, or request account deletion anytime inside My Account.',
  },
];

export function PrivacyPolicyPage() {
  const { navigate } = useNexus();

  return (
    <div className="min-h-screen bg-[#F5F7F6] text-[#172B25]">
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-[#E3EAE6]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => {
              let target = '/';
              try {
                const saved = window.sessionStorage.getItem('nexus_privacy_return');
                if (saved && saved.startsWith('/') && !saved.startsWith('/privacy')) {
                  target = saved;
                }
              } catch {
                // Ignore storage errors
              }
              navigate(target);
            }}
            className="inline-flex items-center gap-2 text-sm font-medium text-[#0F5C45] hover:text-[#0B4635] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>

          <button
            type="button"
            onClick={() => navigate('/')}
            className="flex items-center gap-2 cursor-pointer"
          >
            <span className="w-7 h-7 rounded-lg bg-[#0F5C45] text-white font-display font-bold text-xs flex items-center justify-center">
              NX
            </span>
            <span className="font-display font-bold text-[#14213D] tracking-tight text-sm sm:text-base">
              NEXUS AI
            </span>
          </button>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-8 nx-page-enter">
        <div className="space-y-3">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#0F5C45]">
            Legal &amp; Privacy
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#14213D] tracking-tight">
            Privacy &amp; Cookie Policy
          </h1>
          <p className="text-sm sm:text-base text-[#64748B] max-w-2xl leading-relaxed">
            How NEXUS AI uses essential cookies, local browser preferences, and account storage to
            provide a secure, reliable Government Tender &amp; Trader Intelligence experience.
          </p>
          <p className="text-xs text-[#64748B]">Last updated: December 2026</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {SECTIONS.map((section) => {
            const Icon = section.icon;
            return (
              <section
                key={section.title}
                className="bg-white border border-[#E3EAE6] rounded-2xl p-5 shadow-[0_1px_2px_rgba(20,33,61,0.04)] space-y-2.5 nx-card"
              >
                <div className="w-9 h-9 rounded-xl bg-[#E7F1EC] text-[#0F5C45] flex items-center justify-center">
                  <Icon className="w-4 h-4" aria-hidden="true" />
                </div>
                <h2 className="text-base font-semibold text-[#14213D]">{section.title}</h2>
                <p className="text-xs sm:text-sm text-[#64748B] leading-relaxed">{section.body}</p>
              </section>
            );
          })}
        </div>

        <section className="bg-white border border-[#E3EAE6] rounded-2xl p-6 shadow-[0_1px_2px_rgba(20,33,61,0.04)] space-y-3">
          <h2 className="text-base font-semibold text-[#14213D]">Managing Cookies &amp; Preferences</h2>
          <p className="text-xs sm:text-sm text-[#64748B] leading-relaxed">
            You can clear cookies or local site storage at any time through your browser settings.
            Note that disabling essential session cookies will sign you out of authenticated
            account features such as your private workspace, watchlists, and document uploads.
          </p>
          <div className="pt-2 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/dashboard')}
              className="nx-btn px-4 py-2 rounded-xl bg-[#0F5C45] hover:bg-[#0B4635] text-white text-xs sm:text-sm font-medium cursor-pointer"
            >
              Open Dashboard
            </button>
            <button
              type="button"
              onClick={() => navigate('/account')}
              className="nx-btn px-4 py-2 rounded-xl border border-[#E3EAE6] bg-white hover:bg-[#E7F1EC]/60 text-[#172B25] text-xs sm:text-sm font-medium cursor-pointer"
            >
              My Account Settings
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}
