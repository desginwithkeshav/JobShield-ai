import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  FileCode2,
  FileDown,
  Lock,
  Shield,
  ShieldCheck,
  Trash2,
  Users,
  XCircle,
} from 'lucide-react';
import { FIRESTORE_RULES_CONTENT } from '../lib/firestoreRulesText';
import { isLiveFirebaseActive } from '../lib/firebase';
import type {
  AccountStatus,
  AppUser,
  FlaggedPattern,
  ManagedUserRecord,
  PatternStatus,
} from '../types/auth';
import { canAccessAdminDashboard, computeAdminPatternStats } from '../utils/anonymizer';
import { exportAdminSummaryPdf, exportFlaggedPatternPdf } from '../utils/pdfExport';
import { RiskIndicator } from './RiskVisuals';
import { UsersManagementTab } from './UsersManagementTab';

interface AdminDashboardViewProps {
  user: AppUser | null;
  patterns: FlaggedPattern[];
  managedUsers: ManagedUserRecord[];
  usersLoading: boolean;
  usersError: string | null;
  onRefreshUsers: () => Promise<void>;
  onToggleUserStatus: (uid: string, nextStatus: AccountStatus) => Promise<void>;
  onDeleteUser: (uid: string) => Promise<void>;
  onModerate: (id: string, status: PatternStatus) => Promise<void>;
  onDeletePattern: (id: string) => Promise<void>;
  onReturnToDashboard: () => void;
  onSwitchToDemoAdmin: () => Promise<void>;
}

const STATUS_FILTERS: Array<PatternStatus | 'all'> = ['all', 'pending', 'approved', 'rejected'];

export function AdminDashboardView({
  user,
  patterns,
  managedUsers,
  usersLoading,
  usersError,
  onRefreshUsers,
  onToggleUserStatus,
  onDeleteUser,
  onModerate,
  onDeletePattern,
  onReturnToDashboard,
  onSwitchToDemoAdmin,
}: AdminDashboardViewProps) {
  const [activeTab, setActiveTab] = useState<'moderation' | 'users' | 'rules'>('moderation');
  const [statusFilter, setStatusFilter] = useState<PatternStatus | 'all'>('all');
  const [copiedRules, setCopiedRules] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const isAuthorized = canAccessAdminDashboard(user?.role);
  const stats = useMemo(() => computeAdminPatternStats(patterns), [patterns]);
  const filteredPatterns = useMemo(
    () =>
      statusFilter === 'all'
        ? patterns
        : patterns.filter((p) => p.status === statusFilter),
    [patterns, statusFilter]
  );

  // Strict RBAC guard
  if (!isAuthorized) {
    return (
      <div className="mx-auto max-w-lg py-12 text-center">
        <div className="glass-panel rounded-2xl p-8">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-red-200 bg-red-50 text-red-700">
            <Lock className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="mt-4 font-display text-2xl font-bold text-zinc-950">
            Access Denied
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-zinc-600">
            The Admin Dashboard and scam-pattern moderation queue are restricted to authorized admin accounts listed in <span className="font-mono font-semibold text-zinc-950">ADMIN_EMAILS</span>.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onReturnToDashboard}
              className="rounded-lg bg-[#09090B] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#27272A] transition-colors cursor-pointer"
            >
              Return to Dashboard
            </button>
            {!isLiveFirebaseActive && (
              <button
                type="button"
                onClick={() => {
                  void onSwitchToDemoAdmin();
                }}
                className="rounded-lg border border-zinc-300 bg-white px-4 py-2.5 text-xs font-semibold text-zinc-950 hover:bg-zinc-50 transition-colors cursor-pointer"
              >
                Switch to Demo Admin
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  const handleAction = async (id: string, status: PatternStatus) => {
    setBusyId(id);
    try {
      await onModerate(id, status);
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    try {
      await onDeletePattern(id);
    } finally {
      setBusyId(null);
    }
  };

  const handleCopyRules = async () => {
    try {
      await navigator.clipboard.writeText(FIRESTORE_RULES_CONTENT);
      setCopiedRules(true);
      setTimeout(() => setCopiedRules(false), 2400);
    } catch {
      // ignore clipboard errors
    }
  };

  const maxCategoryCount = Math.max(1, ...stats.topCategories.map((c) => c.count));
  const maxDomainCount = Math.max(1, ...stats.topDomains.map((d) => d.count));

  const handleExportAdminPdf = () => {
    exportAdminSummaryPdf({
      generatedBy: user?.email || 'Admin',
      users: managedUsers,
      patterns,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-zinc-600">
            <Shield className="h-3.5 w-3.5 text-zinc-950 shrink-0" aria-hidden="true" />
            <span>Admin Moderation Console</span>
          </div>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-zinc-950 sm:text-3xl">
            Admin Dashboard
          </h1>
          <p className="mt-1 text-sm text-zinc-600">
            Review anonymized user-submitted scam indicators, manage users, and inspect production Firestore security rules.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportAdminPdf}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#09090B] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#27272A] transition-colors cursor-pointer whitespace-nowrap"
          >
            <FileDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Export Admin Report (.PDF)</span>
          </button>

          <div className="flex flex-wrap items-center gap-1 rounded-xl border border-zinc-200 bg-white p-1 shadow-sm">
          <button
            type="button"
            onClick={() => setActiveTab('moderation')}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'moderation' ? 'bg-[#09090B] text-white' : 'text-zinc-600 hover:text-zinc-950'
            }`}
          >
            Moderation Queue
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('users')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'users' ? 'bg-[#09090B] text-white' : 'text-zinc-600 hover:text-zinc-950'
            }`}
          >
            <Users className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Users</span>
            {managedUsers.length > 0 && (
              <span className="font-mono text-[11px] opacity-80 tabular-nums">
                {managedUsers.length}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('rules')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'rules' ? 'bg-[#09090B] text-white' : 'text-zinc-600 hover:text-zinc-950'
            }`}
          >
            <FileCode2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Firebase Security Rules</span>
          </button>
          </div>
        </div>
      </div>

      {activeTab === 'users' && user ? (
        <UsersManagementTab
          currentAdmin={user}
          users={managedUsers}
          loading={usersLoading}
          error={usersError}
          onRefresh={onRefreshUsers}
          onToggleStatus={onToggleUserStatus}
          onDeleteUser={onDeleteUser}
        />
      ) : activeTab === 'moderation' ? (
        <>
          {/* KPIs */}
          <section aria-label="Moderation KPIs" className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="glass-panel rounded-2xl p-6">
              <p className="text-xs font-medium text-zinc-500">Total Flagged Patterns</p>
              <p className="mt-2 font-mono text-3xl font-semibold text-zinc-950 tabular-nums">
                {stats.total}
              </p>
              <p className="mt-1 text-xs text-zinc-500">
                {stats.rejected} rejected · anonymized only
              </p>
            </div>

            <div className="glass-panel rounded-2xl p-6">
              <p className="text-xs font-medium text-zinc-500">Pending Review</p>
              <p className={`mt-2 font-mono text-3xl font-semibold tabular-nums ${stats.pending > 0 ? 'text-amber-700' : 'text-zinc-950'}`}>
                {stats.pending}
              </p>
              <p className="mt-1 text-xs text-zinc-500">Awaiting admin approval</p>
            </div>

            <div className="glass-panel rounded-2xl p-6">
              <p className="text-xs font-medium text-zinc-500">Approved Public Alerts</p>
              <p className={`mt-2 font-mono text-3xl font-semibold tabular-nums ${stats.approved > 0 ? 'text-emerald-700' : 'text-zinc-950'}`}>
                {stats.approved}
              </p>
              <p className="mt-1 text-xs text-zinc-500">Shown on Dashboard Alerts panel</p>
            </div>
          </section>

          {/* Breakdown Charts */}
          <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="glass-panel rounded-2xl p-6">
              <h2 className="font-display text-base font-semibold text-zinc-950">
                Critical Threat Categories
              </h2>
              {stats.topCategories.length === 0 ? (
                <p className="mt-4 text-xs text-zinc-500">No flagged patterns recorded yet.</p>
              ) : (
                <ul className="mt-4 space-y-3">
                  {stats.topCategories.map((item) => (
                    <li key={item.category}>
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="truncate font-medium text-zinc-950">{item.category}</span>
                        <span className="font-mono text-zinc-600 tabular-nums">{item.count}</span>
                      </div>
                      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-zinc-200">
                        <div
                          className="h-full rounded-full bg-[#09090B]"
                          style={{ width: `${(item.count / maxCategoryCount) * 100}%` }}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="glass-panel rounded-2xl p-6">
              <h2 className="font-display text-base font-semibold text-zinc-950">
                Top Reported Suspicious Domains
              </h2>
              {stats.topDomains.length === 0 ? (
                <p className="mt-4 text-xs text-zinc-500">No suspicious domains reported yet.</p>
              ) : (
                <ul className="mt-4 space-y-3">
                  {stats.topDomains.map((item) => (
                    <li key={item.domain}>
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="truncate font-mono text-zinc-950">{item.domain}</span>
                        <span className="font-mono text-zinc-600 tabular-nums">{item.count}</span>
                      </div>
                      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-zinc-200">
                        <div
                          className="h-full rounded-full bg-zinc-700"
                          style={{ width: `${(item.count / maxDomainCount) * 100}%` }}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>

          {/* Moderation Queue */}
          <section className="glass-panel overflow-hidden rounded-2xl">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 px-6 py-4">
              <h2 className="font-display text-base font-semibold text-zinc-950">
                Pattern Moderation Queue
              </h2>
              <div className="flex flex-wrap items-center gap-1 rounded-lg border border-zinc-200 bg-zinc-50 p-1">
                {STATUS_FILTERS.map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`rounded-md px-3 py-1 text-xs font-semibold capitalize transition-colors cursor-pointer ${
                      statusFilter === st ? 'bg-[#09090B] text-white' : 'text-zinc-600 hover:text-zinc-950'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            {filteredPatterns.length === 0 ? (
              <div className="px-6 py-12 text-center text-sm text-zinc-600">
                No flagged patterns in this queue view.
              </div>
            ) : (
              <ul className="divide-y divide-zinc-200">
                {filteredPatterns.map((pattern) => {
                  const isBusy = busyId === pattern.id;
                  const statusClasses =
                    pattern.status === 'approved'
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : pattern.status === 'rejected'
                      ? 'bg-red-50 text-red-700 border-red-200'
                      : 'bg-amber-50 text-amber-700 border-amber-200';

                  return (
                    <li key={pattern.id} className="p-6 space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span
                              className={`rounded-full border px-2.5 py-0.5 font-semibold capitalize ${statusClasses}`}
                            >
                              {pattern.status}
                            </span>
                            <span className="font-mono text-zinc-600 tabular-nums">
                              Score {pattern.riskScore}/100
                            </span>
                            <RiskIndicator level={pattern.riskLevel} compact />
                          </div>
                          <h3 className="mt-2 font-display text-base font-semibold text-zinc-950">
                            {pattern.category}
                          </h3>
                          <p className="mt-0.5 font-mono text-xs text-zinc-700 break-all">
                            Domain: {pattern.suspiciousDomain}
                            {pattern.emailDomain && pattern.emailDomain !== pattern.suspiciousDomain
                              ? ` · Email domain: @${pattern.emailDomain}`
                              : ''}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => exportFlaggedPatternPdf(pattern)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-zinc-50 hover:border-zinc-400 transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <FileDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span>Export .PDF</span>
                          </button>
                          {pattern.status !== 'approved' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleAction(pattern.id, 'approved')}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-[#09090B] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#27272A] transition-colors cursor-pointer disabled:opacity-50"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              <span>Approve</span>
                            </button>
                          )}
                          {pattern.status !== 'rejected' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleAction(pattern.id, 'rejected')}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-700 hover:bg-amber-100 transition-colors cursor-pointer disabled:opacity-50"
                            >
                              <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              <span>Reject</span>
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={isBusy}
                            aria-label={`Delete flagged pattern ${pattern.category}`}
                            onClick={() => handleDelete(pattern.id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-950 hover:border-red-300 hover:bg-red-50 hover:text-red-700 transition-colors cursor-pointer disabled:opacity-50"
                          >
                            <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span>Delete</span>
                          </button>
                        </div>
                      </div>

                      <p className="text-sm text-zinc-700">{pattern.summaryNote}</p>

                      {pattern.warningTags.length > 0 && (
                        <p className="text-xs text-zinc-500">
                          Tags: {pattern.warningTags.join(' · ')}
                        </p>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </>
      ) : (
        /* Firebase Security Rules Tab */
        <section className="glass-panel rounded-2xl p-6 sm:p-7 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-zinc-950">
                <ShieldCheck className="h-5 w-5 text-zinc-950 shrink-0" aria-hidden="true" />
                <span>Production Firestore Security Rules</span>
              </h2>
              <p className="mt-1 text-xs text-zinc-600">
                Enforces user-only access on <span className="font-mono font-medium text-zinc-950">users/&#123;uid&#125;/scans</span>, anonymized authenticated creation on <span className="font-mono font-medium text-zinc-950">flaggedPatterns</span>, and admin-only moderation.
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopyRules}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#09090B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#27272A] transition-colors cursor-pointer whitespace-nowrap"
            >
              {copiedRules ? (
                <>
                  <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Copied Rules</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Copy firestore.rules</span>
                </>
              )}
            </button>
          </div>

          <pre className="overflow-x-auto rounded-xl border border-zinc-200 bg-zinc-50 p-5 font-mono text-xs leading-relaxed text-zinc-900">
            <code>{FIRESTORE_RULES_CONTENT}</code>
          </pre>

          <p className="text-xs leading-relaxed text-zinc-600">
            Before launching publicly, deploy these rules in Firebase Console &gt; Firestore Database &gt; Rules (or via Firebase CLI) and review the <span className="font-mono font-semibold text-zinc-950">isAdmin()</span> email list or migrate to Firebase Auth custom claims.
          </p>
        </section>
      )}
    </div>
  );
}
