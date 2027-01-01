import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Ban,
  Check,
  CheckCircle2,
  Copy,
  RefreshCw,
  Search,
  Shield,
  Trash2,
} from 'lucide-react';
import type { AccountStatus, AppUser, ManagedUserRecord } from '../types/auth';
import {
  canModifyUserAccount,
  computeUserStats,
  filterManagedUsers,
} from '../utils/userManagement';

interface UsersManagementTabProps {
  currentAdmin: AppUser;
  users: ManagedUserRecord[];
  loading: boolean;
  error: string | null;
  onRefresh: () => Promise<void>;
  onToggleStatus: (uid: string, nextStatus: AccountStatus) => Promise<void>;
  onDeleteUser: (uid: string) => Promise<void>;
}

function formatDateTime(iso: string): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function UsersManagementTab({
  currentAdmin,
  users,
  loading,
  error,
  onRefresh,
  onToggleStatus,
  onDeleteUser,
}: UsersManagementTabProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedUid, setCopiedUid] = useState<string | null>(null);
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [confirmDeleteUser, setConfirmDeleteUser] = useState<ManagedUserRecord | null>(null);

  const stats = useMemo(() => computeUserStats(users), [users]);
  const filteredUsers = useMemo(
    () => filterManagedUsers(users, searchQuery),
    [users, searchQuery]
  );

  const handleCopyUid = async (uid: string) => {
    try {
      await navigator.clipboard.writeText(uid);
      setCopiedUid(uid);
      setTimeout(() => setCopiedUid((prev) => (prev === uid ? null : prev)), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleToggle = async (record: ManagedUserRecord) => {
    if (!canModifyUserAccount(record.uid, currentAdmin.uid)) return;
    const nextStatus: AccountStatus =
      record.status === 'suspended' ? 'active' : 'suspended';
    setBusyUid(record.uid);
    setActionError(null);
    try {
      await onToggleStatus(record.uid, nextStatus);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Unable to update user status.'
      );
    } finally {
      setBusyUid(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDeleteUser) return;
    if (!canModifyUserAccount(confirmDeleteUser.uid, currentAdmin.uid)) {
      setConfirmDeleteUser(null);
      return;
    }
    setBusyUid(confirmDeleteUser.uid);
    setActionError(null);
    try {
      await onDeleteUser(confirmDeleteUser.uid);
      setConfirmDeleteUser(null);
    } catch (err) {
      setConfirmDeleteUser(null);
      setActionError(
        err instanceof Error ? err.message : 'Unable to delete user account.'
      );
    } finally {
      setBusyUid(null);
    }
  };

  const displayedError = actionError || error;

  return (
    <div className="space-y-6">
      {/* KPIs */}
      <section aria-label="User management KPIs" className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="glass-panel rounded-2xl p-6">
          <p className="text-xs font-medium text-zinc-500">Total Users</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-zinc-950 tabular-nums">
            {stats.total}
          </p>
          <p className="mt-1 text-xs text-zinc-500">Registered in Firestore users</p>
        </div>

        <div className="glass-panel rounded-2xl p-6">
          <p className="text-xs font-medium text-zinc-500">Active Users</p>
          <p className={`mt-2 font-mono text-3xl font-semibold tabular-nums ${stats.active > 0 ? 'text-emerald-700' : 'text-zinc-950'}`}>
            {stats.active}
          </p>
          <p className="mt-1 text-xs text-zinc-500">Full workspace access</p>
        </div>

        <div className="glass-panel rounded-2xl p-6">
          <p className="text-xs font-medium text-zinc-500">Suspended Users</p>
          <p className={`mt-2 font-mono text-3xl font-semibold tabular-nums ${stats.suspended > 0 ? 'text-red-700' : 'text-zinc-950'}`}>
            {stats.suspended}
          </p>
          <p className="mt-1 text-xs text-zinc-500">Blocked in real time</p>
        </div>
      </section>

      {displayedError && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-xs leading-relaxed text-red-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
          <span>{displayedError}</span>
        </div>
      )}

      {/* Search & List Card */}
      <section className="glass-panel overflow-hidden rounded-2xl">
        <div className="flex flex-col gap-3 border-b border-zinc-200 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by name, email, or User ID…"
              aria-label="Search users"
              className="w-full rounded-lg border border-zinc-300 bg-white py-2 pl-10 pr-3.5 text-sm text-zinc-950 placeholder-zinc-500 focus:border-zinc-950 focus:outline-none focus:ring-2 focus:ring-black"
            />
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={() => {
              setActionError(null);
              void onRefresh();
            }}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-950 hover:bg-zinc-50 hover:border-zinc-400 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 shrink-0 ${loading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>Refresh Users</span>
          </button>
        </div>

        {loading && users.length === 0 ? (
          <div className="px-6 py-12 text-center text-sm text-zinc-600">
            Loading registered users…
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="px-6 py-12 text-center text-sm text-zinc-600">
            {users.length === 0
              ? 'No user profiles found yet. Users appear here automatically when they sign in.'
              : 'No users match your search filter.'}
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-zinc-200 bg-zinc-50 text-xs font-medium text-zinc-600">
                  <tr>
                    <th className="px-6 py-3.5">User</th>
                    <th className="px-4 py-3.5">User ID</th>
                    <th className="px-4 py-3.5">Last Login</th>
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-6 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200">
                  {filteredUsers.map((record) => {
                    const isSelf = !canModifyUserAccount(record.uid, currentAdmin.uid);
                    const isBusy = busyUid === record.uid;
                    const isSuspended = record.status === 'suspended';

                    return (
                      <tr key={record.uid} className="hover:bg-zinc-50 transition-colors">
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3 min-w-0">
                            {record.photoURL ? (
                              <img
                                src={record.photoURL}
                                alt={record.displayName}
                                referrerPolicy="no-referrer"
                                className="h-9 w-9 rounded-full border border-zinc-200 object-cover shrink-0"
                              />
                            ) : (
                              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#09090B] font-display text-xs font-bold text-white">
                                {record.displayName.slice(0, 2).toUpperCase()}
                              </div>
                            )}
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="truncate font-semibold text-zinc-950">
                                  {record.displayName}
                                </span>
                                <span
                                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                                    record.role === 'admin'
                                      ? 'border-zinc-950 bg-zinc-950 text-white'
                                      : 'border-zinc-200 bg-zinc-100 text-zinc-700'
                                  }`}
                                >
                                  {record.role === 'admin' && (
                                    <Shield className="h-3 w-3 shrink-0" aria-hidden="true" />
                                  )}
                                  <span>{record.role === 'admin' ? 'Admin' : 'User'}</span>
                                </span>
                              </div>
                              <p className="truncate font-mono text-xs text-zinc-600">
                                {record.email}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="px-4 py-4">
                          <div className="inline-flex items-center gap-1.5">
                            <span
                              title={record.uid}
                              className="font-mono text-xs text-zinc-700 max-w-[140px] truncate"
                            >
                              {record.uid}
                            </span>
                            <button
                              type="button"
                              aria-label={`Copy User ID for ${record.email}`}
                              onClick={() => handleCopyUid(record.uid)}
                              className="rounded p-1 text-zinc-500 hover:bg-zinc-200 hover:text-zinc-950 transition-colors cursor-pointer"
                            >
                              {copiedUid === record.uid ? (
                                <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                              )}
                            </button>
                          </div>
                        </td>

                        <td className="px-4 py-4 whitespace-nowrap text-xs text-zinc-700 tabular-nums">
                          {formatDateTime(record.lastLoginAt)}
                        </td>

                        <td className="px-4 py-4 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                              isSuspended
                                ? 'bg-red-50 text-red-700 border-red-200'
                                : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            }`}
                          >
                            {isSuspended ? (
                              <>
                                <Ban className="h-3 w-3 shrink-0" aria-hidden="true" />
                                <span>Suspended</span>
                              </>
                            ) : (
                              <>
                                <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                                <span>Active</span>
                              </>
                            )}
                          </span>
                        </td>

                        <td className="px-6 py-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              disabled={isSelf || isBusy}
                              title={
                                isSelf
                                  ? 'You cannot suspend your own admin account'
                                  : isSuspended
                                  ? 'Restore account access'
                                  : 'Suspend account immediately'
                              }
                              onClick={() => handleToggle(record)}
                              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 ${
                                isSuspended
                                  ? 'bg-[#09090B] text-white hover:bg-[#27272A]'
                                  : 'border border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100'
                              }`}
                            >
                              {isSuspended ? 'Activate' : 'Suspend'}
                            </button>
                            <button
                              type="button"
                              disabled={isSelf || isBusy}
                              aria-label={`Delete user ${record.email}`}
                              title={
                                isSelf
                                  ? 'You cannot delete your own admin account'
                                  : 'Delete user profile and scans'
                              }
                              onClick={() => setConfirmDeleteUser(record)}
                              className="inline-flex items-center gap-1 rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-950 hover:border-red-300 hover:bg-red-50 hover:text-red-700 transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              <span>Delete</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Card Layout */}
            <ul className="divide-y divide-zinc-200 md:hidden">
              {filteredUsers.map((record) => {
                const isSelf = !canModifyUserAccount(record.uid, currentAdmin.uid);
                const isBusy = busyUid === record.uid;
                const isSuspended = record.status === 'suspended';

                return (
                  <li key={record.uid} className="p-5 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-zinc-950 truncate">
                            {record.displayName}
                          </span>
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                              record.role === 'admin'
                                ? 'border-zinc-950 bg-zinc-950 text-white'
                                : 'border-zinc-200 bg-zinc-100 text-zinc-700'
                            }`}
                          >
                            {record.role === 'admin' ? 'Admin' : 'User'}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate font-mono text-xs text-zinc-600">
                          {record.email}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                          isSuspended
                            ? 'bg-red-50 text-red-700 border-red-200'
                            : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        }`}
                      >
                        {isSuspended ? 'Suspended' : 'Active'}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 text-xs text-zinc-600">
                      <div className="inline-flex min-w-0 items-center gap-1.5">
                        <span className="truncate font-mono">{record.uid}</span>
                        <button
                          type="button"
                          aria-label={`Copy User ID for ${record.email}`}
                          onClick={() => handleCopyUid(record.uid)}
                          className="shrink-0 rounded p-1 text-zinc-500 hover:bg-zinc-200 hover:text-zinc-950 cursor-pointer"
                        >
                          {copiedUid === record.uid ? (
                            <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                        </button>
                      </div>
                      <span className="shrink-0 tabular-nums">
                        {formatDateTime(record.lastLoginAt)}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        disabled={isSelf || isBusy}
                        onClick={() => handleToggle(record)}
                        className={`flex-1 rounded-lg px-3 py-2 text-xs font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 ${
                          isSuspended
                            ? 'bg-[#09090B] text-white hover:bg-[#27272A]'
                            : 'border border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100'
                        }`}
                      >
                        {isSuspended ? 'Activate' : 'Suspend'}
                      </button>
                      <button
                        type="button"
                        disabled={isSelf || isBusy}
                        aria-label={`Delete user ${record.email}`}
                        onClick={() => setConfirmDeleteUser(record)}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs font-medium text-zinc-950 hover:border-red-300 hover:bg-red-50 hover:text-red-700 transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>Delete</span>
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </section>

      {/* Delete User Confirmation Modal */}
      {confirmDeleteUser && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-delete-user-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/40 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 shadow-xl">
            <h2
              id="confirm-delete-user-title"
              className="font-display text-lg font-semibold text-zinc-950"
            >
              Delete user account data?
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-zinc-600">
              This permanently deletes the Firestore profile{' '}
              <span className="font-mono text-xs font-semibold text-zinc-950">
                users/{confirmDeleteUser.uid}
              </span>{' '}
              ({confirmDeleteUser.email}) and all scans inside their{' '}
              <span className="font-mono text-xs font-semibold text-zinc-950">scans</span> subcollection.
            </p>
            <p className="mt-2 text-xs text-zinc-500">
              Note: Firebase Authentication credentials themselves are managed separately in Firebase Console → Authentication.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmDeleteUser(null)}
                className="rounded-lg border border-zinc-300 bg-white px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-zinc-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyUid === confirmDeleteUser.uid}
                onClick={handleConfirmDelete}
                className="rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 cursor-pointer disabled:opacity-50"
              >
                {busyUid === confirmDeleteUser.uid ? 'Deleting…' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
