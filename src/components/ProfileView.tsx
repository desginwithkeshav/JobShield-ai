import React, { useState } from 'react';
import {
  Cloud,
  Download,
  HardDrive,
  LogOut,
  Shield,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import { isLiveFirebaseActive } from '../lib/firebase';
import type { AppUser } from '../types/auth';
import type { ScanRecord } from '../types/scan';
import { computeDashboardStats } from '../utils/scamRules';

interface ProfileViewProps {
  user: AppUser | null;
  scans: ScanRecord[];
  unsyncedLocalCount: number;
  onSyncLocalToCloud: () => Promise<void>;
  onDeleteAllScans: () => Promise<void>;
  onOpenAuthModal: () => void;
  onSignOut: () => Promise<void>;
}

export function ProfileView({
  user,
  scans,
  unsyncedLocalCount,
  onSyncLocalToCloud,
  onDeleteAllScans,
  onOpenAuthModal,
  onSignOut,
}: ProfileViewProps) {
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const stats = computeDashboardStats(scans);
  const isCloudLive = Boolean(user && !user.isDemo && isLiveFirebaseActive);

  const handleExportAllJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      account: user ? { email: user.email, role: user.role } : { mode: 'guest' },
      totalScans: scans.length,
      scans,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `jobshield-history-export-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setStatusMessage('Scan history exported as JSON.');
    setTimeout(() => setStatusMessage(null), 2800);
  };

  const handleSync = async () => {
    setSyncing(true);
    setStatusMessage(null);
    try {
      await onSyncLocalToCloud();
      setStatusMessage('Local scans synced successfully.');
      setTimeout(() => setStatusMessage(null), 2800);
    } catch {
      // Inline workspace banner in App.tsx displays the actionable error message.
    } finally {
      setSyncing(false);
    }
  };

  const handleConfirmDelete = async () => {
    setDeleting(true);
    setStatusMessage(null);
    try {
      await onDeleteAllScans();
      setConfirmDeleteOpen(false);
      setStatusMessage(
        user
          ? isCloudLive
            ? 'All cloud scans deleted.'
            : 'All demo cloud scans deleted.'
          : 'All local scans deleted.'
      );
      setTimeout(() => setStatusMessage(null), 3000);
    } catch {
      setConfirmDeleteOpen(false);
      // Inline workspace banner in App.tsx displays the actionable error message.
    } finally {
      setDeleting(false);
    }
  };

  if (!user) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-zinc-950 sm:text-3xl">
            User Profile
          </h1>
          <p className="mt-1.5 text-sm text-zinc-600">
            Currently browsing as Guest using local browser storage.
          </p>
        </div>

        <div className="glass-panel rounded-2xl p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-zinc-200 bg-zinc-100 text-zinc-950">
            <UserIcon className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="mt-4 font-display text-lg font-semibold text-zinc-950">
            Sign in to enable cloud sync &amp; profile stats
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-zinc-600">
            Keep your scan history synchronized across devices, export personal records, and flag anonymized scam patterns for moderation.
          </p>
          <button
            type="button"
            onClick={onOpenAuthModal}
            className="mt-6 rounded-lg bg-[#09090B] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#27272A] transition-colors cursor-pointer"
          >
            Sign In / Create Account
          </button>
        </div>

        <div className="glass-panel rounded-2xl p-6">
          <h3 className="font-display text-base font-semibold text-zinc-950">Guest Data Controls</h3>
          <p className="mt-1 text-xs text-zinc-600">
            Export or clear the {scans.length} scan(s) currently saved in this browser.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={handleExportAllJson}
              className="inline-flex items-center gap-2 rounded-lg border border-zinc-300 bg-white px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-zinc-50 hover:border-zinc-400 transition-colors cursor-pointer"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>Export All History (JSON)</span>
            </button>
            <button
              type="button"
              disabled={scans.length === 0}
              onClick={() => setConfirmDeleteOpen(true)}
              className="inline-flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 transition-colors cursor-pointer disabled:opacity-40"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              <span>Delete All Local Scans</span>
            </button>
          </div>
          {statusMessage && <p className="mt-3 text-xs font-medium text-emerald-700">{statusMessage}</p>}
        </div>

        {confirmDeleteOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-del-guest"
            className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/40 p-4 backdrop-blur-sm"
          >
            <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 shadow-xl">
              <h2 id="confirm-del-guest" className="font-display text-lg font-semibold text-zinc-950">
                Delete all local scans?
              </h2>
              <p className="mt-2 text-sm text-zinc-600">
                This permanently removes {scans.length} record(s) from this browser.
              </p>
              <div className="mt-6 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setConfirmDeleteOpen(false)}
                  className="rounded-lg border border-zinc-300 bg-white px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-zinc-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={handleConfirmDelete}
                  className="rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 cursor-pointer disabled:opacity-50"
                >
                  {deleting ? 'Deleting…' : 'Delete All'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  const initials = user.displayName
    .split(/\s+/)
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const providerLabel =
    user.provider === 'google'
      ? 'Google Sign-In'
      : user.provider === 'password'
      ? 'Email / Password'
      : user.provider === 'demo-admin'
      ? 'Demo Admin Session'
      : 'Demo User Session';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-zinc-950 sm:text-3xl">
            User Profile
          </h1>
          <p className="mt-1.5 text-sm text-zinc-600">
            Account details, personal safety metrics, and privacy controls.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            void onSignOut();
          }}
          className="inline-flex items-center gap-2 rounded-lg border border-zinc-300 bg-white px-4 py-2 text-xs font-semibold text-zinc-950 hover:border-red-300 hover:bg-red-50 hover:text-red-700 transition-colors cursor-pointer"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          <span>Sign Out</span>
        </button>
      </div>

      {statusMessage && (
        <p role="status" className="text-xs font-semibold text-emerald-700">
          {statusMessage}
        </p>
      )}

      {/* Account Summary Card */}
      <section className="glass-panel rounded-2xl p-6 sm:p-7">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            {user.photoURL ? (
              <img
                src={user.photoURL}
                alt={user.displayName}
                referrerPolicy="no-referrer"
                className="h-14 w-14 rounded-full border border-zinc-200 object-cover"
              />
            ) : (
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#09090B] font-display text-lg font-bold text-white">
                {initials}
              </div>
            )}

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="font-display text-xl font-bold text-zinc-950 truncate">
                  {user.displayName}
                </h2>
                <span className="inline-flex items-center gap-1 rounded-full border border-zinc-200 bg-zinc-100 px-2.5 py-0.5 text-xs font-semibold text-zinc-950">
                  {user.role === 'admin' ? (
                    <>
                      <Shield className="h-3 w-3" aria-hidden="true" />
                      <span>Admin</span>
                    </>
                  ) : (
                    <span>Standard User</span>
                  )}
                </span>
              </div>
              <p className="mt-0.5 font-mono text-xs text-zinc-600 break-all">{user.email}</p>
              <p className="mt-1.5 text-xs text-zinc-500">
                {providerLabel} · Joined{' '}
                {new Date(user.joinedAt).toLocaleDateString(undefined, {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                })}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs font-medium text-zinc-700">
            {isCloudLive ? (
              <>
                <Cloud className="h-4 w-4 text-emerald-700 shrink-0" aria-hidden="true" />
                <span>Live Cloud Firestore</span>
              </>
            ) : (
              <>
                <HardDrive className="h-4 w-4 text-zinc-950 shrink-0" aria-hidden="true" />
                <span>Local Demo Storage</span>
              </>
            )}
          </div>
        </div>
      </section>

      {/* Personal Safety Stats */}
      <section aria-label="Personal safety stats" className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="glass-panel rounded-2xl p-6">
          <p className="text-xs font-medium text-zinc-500">Total Scans</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-zinc-950 tabular-nums">
            {stats.totalScans}
          </p>
          <p className="mt-1 text-xs text-zinc-500">Saved under your account</p>
        </div>

        <div className="glass-panel rounded-2xl p-6">
          <p className="text-xs font-medium text-zinc-500">High / Critical Alerts Avoided</p>
          <p className={`mt-2 font-mono text-3xl font-semibold tabular-nums ${stats.highOrCriticalCount > 0 ? 'text-red-700' : 'text-zinc-950'}`}>
            {stats.highOrCriticalCount}
          </p>
          <p className="mt-1 text-xs text-zinc-500">Flagged before proceeding</p>
        </div>

        <div className="glass-panel rounded-2xl p-6">
          <p className="text-xs font-medium text-zinc-500">Cloud Sync Status</p>
          <p className="mt-2 font-display text-lg font-semibold text-zinc-950">
            {unsyncedLocalCount > 0
              ? `${unsyncedLocalCount} Local Pending`
              : isCloudLive
              ? 'Synced'
              : 'Demo Synced'}
          </p>
          {unsyncedLocalCount > 0 ? (
            <button
              type="button"
              disabled={syncing}
              onClick={handleSync}
              className="mt-2 text-xs font-semibold text-zinc-950 underline underline-offset-4 hover:text-zinc-700 cursor-pointer disabled:opacity-50"
            >
              {syncing ? 'Syncing…' : 'Sync local scans now'}
            </button>
          ) : (
            <p className="mt-1 text-xs text-zinc-500">
              {isCloudLive ? 'users/{uid}/scans active' : 'Simulated per-user storage'}
            </p>
          )}
        </div>
      </section>

      {/* Privacy & Data Controls */}
      <section className="glass-panel rounded-2xl p-6 sm:p-7">
        <h2 className="font-display text-lg font-semibold text-zinc-950">
          Privacy &amp; Data Controls
        </h2>
        <p className="mt-1.5 text-sm text-zinc-600">
          Your scans remain private to your account. Only anonymized non-PII indicators are ever shared when you explicitly flag a pattern.
        </p>

        <div className="mt-5 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={handleExportAllJson}
            className="inline-flex items-center gap-2 rounded-lg border border-zinc-300 bg-white px-4 py-2.5 text-xs font-semibold text-zinc-950 hover:bg-zinc-50 hover:border-zinc-400 transition-colors cursor-pointer"
          >
            <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Export All Personal Scan History (JSON)</span>
          </button>

          <button
            type="button"
            disabled={scans.length === 0}
            onClick={() => setConfirmDeleteOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-700 hover:bg-red-100 transition-colors cursor-pointer disabled:opacity-40"
          >
            <Trash2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Delete All My Cloud Scans</span>
          </button>
        </div>
      </section>

      {confirmDeleteOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-del-cloud"
          className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/40 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 shadow-xl">
            <h2 id="confirm-del-cloud" className="font-display text-lg font-semibold text-zinc-950">
              Delete all your cloud scans?
            </h2>
            <p className="mt-2 text-sm text-zinc-600">
              This permanently deletes all {scans.length} scan report(s) stored under your account. This action cannot be undone.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmDeleteOpen(false)}
                className="rounded-lg border border-zinc-300 bg-white px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-zinc-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 cursor-pointer disabled:opacity-50"
              >
                {deleting ? 'Deleting…' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
