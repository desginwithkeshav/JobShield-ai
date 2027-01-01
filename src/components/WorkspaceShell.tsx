import React, { useState } from 'react';
import {
  Chrome,
  History,
  Home,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  Plus,
  ScanSearch,
  Shield,
  ShieldCheck,
  User as UserIcon,
  X,
} from 'lucide-react';
import type { AppUser } from '../types/auth';
import type { AppView } from '../types/scan';
import { isLiveFirebaseActive } from '../lib/firebase';

interface WorkspaceShellProps {
  activeView: AppView;
  user: AppUser | null;
  onNavigate: (view: AppView) => void;
  onStartNewScan: (tab?: 'message' | 'document' | 'url') => void;
  onOpenAuthModal: () => void;
  onOpenExtensionModal: () => void;
  onSignOut: () => void;
  historyCount: number;
  pendingModerationCount: number;
  children: React.ReactNode;
}

const VIEW_TITLES: Record<AppView, string> = {
  landing: 'Home',
  dashboard: 'Dashboard Overview',
  scanner: 'Unified Smart Scanner',
  report: 'Analysis Report',
  history: 'Scan History',
  profile: 'User Profile',
  admin: 'Admin Dashboard',
};

export function WorkspaceShell({
  activeView,
  user,
  onNavigate,
  onStartNewScan,
  onOpenAuthModal,
  onOpenExtensionModal,
  onSignOut,
  historyCount,
  pendingModerationCount,
  children,
}: WorkspaceShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isAdmin = user?.role === 'admin';

  const navItems: Array<{
    id: Exclude<AppView, 'landing' | 'report'>;
    label: string;
    Icon: typeof LayoutDashboard;
    count?: number;
  }> = [
    { id: 'dashboard', label: 'Dashboard', Icon: LayoutDashboard },
    { id: 'scanner', label: 'Smart Scanner', Icon: ScanSearch },
    { id: 'history', label: 'Scan History', Icon: History, count: historyCount },
    { id: 'profile', label: 'User Profile', Icon: UserIcon },
    ...(isAdmin
      ? [
          {
            id: 'admin' as const,
            label: 'Admin Dashboard',
            Icon: Shield,
            count: pendingModerationCount > 0 ? pendingModerationCount : undefined,
          },
        ]
      : []),
  ];

  const handleNavClick = (view: AppView) => {
    onNavigate(view);
    setMobileMenuOpen(false);
  };

  const userInitials = user
    ? user.displayName
        .split(/\s+/)
        .map((n) => n[0])
        .join('')
        .slice(0, 2)
        .toUpperCase()
    : 'G';

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-zinc-950 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-64 lg:shrink-0 lg:flex-col border-r border-zinc-200 bg-white">
        <div className="flex h-16 items-center gap-2.5 border-b border-zinc-200 px-6">
          <button
            type="button"
            onClick={() => handleNavClick('landing')}
            className="flex items-center gap-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black rounded-md cursor-pointer"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#09090B] text-white shrink-0">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="font-display text-base font-bold tracking-tight text-zinc-950 whitespace-nowrap">
              JobShield AI
            </span>
          </button>
        </div>

        <nav aria-label="Workspace navigation" className="flex-1 space-y-1 p-4 overflow-y-auto">
          {navItems.map(({ id, label, Icon, count }) => {
            const isActive = activeView === id || (id === 'history' && activeView === 'report');
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleNavClick(id)}
                className={`flex w-full items-center justify-between rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'bg-[#09090B] text-white'
                    : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon
                    className={`h-4 w-4 shrink-0 ${isActive ? 'text-white' : 'text-zinc-500'}`}
                    aria-hidden="true"
                  />
                  <span className="truncate">{label}</span>
                </span>
                {typeof count === 'number' && (
                  <span
                    className={`font-mono text-xs tabular-nums ${
                      isActive
                        ? 'text-zinc-300'
                        : id === 'admin'
                        ? 'rounded-full bg-amber-50 border border-amber-200 px-1.5 py-0.5 text-[11px] font-semibold text-amber-700'
                        : 'text-zinc-500'
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
          <div className="pt-3 mt-3 border-t border-zinc-200">
            <button
              type="button"
              onClick={onOpenExtensionModal}
              className="flex w-full items-center gap-2.5 rounded-lg border border-zinc-300 bg-white px-3.5 py-2.5 text-sm font-medium text-zinc-950 transition-colors hover:bg-zinc-50 hover:border-zinc-400 whitespace-nowrap cursor-pointer"
            >
              <Chrome className="h-4 w-4 text-zinc-950 shrink-0" aria-hidden="true" />
              <span className="truncate">Browser Extension</span>
            </button>
          </div>
        </nav>

        {/* Bottom Account & Safety Area */}
        <div className="border-t border-zinc-200 p-4 space-y-3">
          {user ? (
            <div className="rounded-xl border border-zinc-200 bg-[#FAFAFA] p-3">
              <button
                type="button"
                onClick={() => handleNavClick('profile')}
                className="flex w-full items-center gap-2.5 text-left cursor-pointer group"
              >
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName}
                    referrerPolicy="no-referrer"
                    className="h-9 w-9 rounded-full border border-zinc-200 object-cover shrink-0"
                  />
                ) : (
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#09090B] font-display text-xs font-bold text-white">
                    {userInitials}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold text-zinc-950 group-hover:underline">
                    {user.displayName}
                  </p>
                  <p className="truncate font-mono text-[11px] text-zinc-500">
                    {user.email}
                  </p>
                </div>
              </button>

              <div className="mt-2.5 flex items-center justify-between border-t border-zinc-200 pt-2 text-[11px]">
                <span className="font-medium text-zinc-600">
                  {user.role === 'admin' ? 'Admin' : 'User'} · {user.isDemo || !isLiveFirebaseActive ? 'Demo' : 'Cloud'}
                </span>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="inline-flex items-center gap-1 font-semibold text-zinc-700 hover:text-red-700 transition-colors cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenAuthModal}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-xs font-semibold text-zinc-950 hover:bg-zinc-50 hover:border-zinc-400 transition-colors cursor-pointer"
            >
              <LogIn className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Sign In / Cloud Sync</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => handleNavClick('landing')}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-medium text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950 transition-colors cursor-pointer"
          >
            <Home className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Back to Home</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <button
            type="button"
            aria-label="Close navigation menu"
            className="fixed inset-0 bg-zinc-950/40 backdrop-blur-sm"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 flex w-72 max-w-[82vw] flex-col border-r border-zinc-200 bg-white shadow-xl">
            <div className="flex h-16 items-center justify-between border-b border-zinc-200 px-5">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#09090B] text-white shrink-0">
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="font-display text-base font-bold text-zinc-950">JobShield AI</span>
              </div>
              <button
                type="button"
                aria-label="Close menu"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg p-2 text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950 cursor-pointer"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <nav aria-label="Mobile workspace navigation" className="flex-1 space-y-1 p-4 overflow-y-auto">
              {navItems.map(({ id, label, Icon, count }) => {
                const isActive = activeView === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => handleNavClick(id)}
                    className={`flex w-full items-center justify-between rounded-lg px-3.5 py-3 text-sm font-medium transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#09090B] text-white'
                        : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{label}</span>
                    </span>
                    {typeof count === 'number' && (
                      <span className={`font-mono text-xs tabular-nums ${isActive ? 'text-zinc-300' : 'text-zinc-500'}`}>
                        {count}
                      </span>
                    )}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenExtensionModal();
                }}
                className="mt-4 flex w-full items-center gap-2.5 rounded-lg border border-zinc-300 bg-white px-3.5 py-3 text-sm font-medium text-zinc-950 hover:bg-zinc-50 cursor-pointer"
              >
                <Chrome className="h-4 w-4 text-zinc-950 shrink-0" aria-hidden="true" />
                <span>Browser Extension</span>
              </button>
              <button
                type="button"
                onClick={() => handleNavClick('landing')}
                className="mt-2 flex w-full items-center gap-2.5 rounded-lg px-3.5 py-3 text-sm font-medium text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950 cursor-pointer"
              >
                <Home className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Back to Home</span>
              </button>
            </nav>

            <div className="border-t border-zinc-200 p-4">
              {user ? (
                <div className="space-y-3">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#09090B] text-xs font-bold text-white">
                      {userInitials}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-zinc-950">{user.displayName}</p>
                      <p className="truncate font-mono text-[11px] text-zinc-500">{user.email}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onSignOut();
                    }}
                    className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-zinc-300 bg-white py-2 text-xs font-semibold text-zinc-950 hover:border-red-300 hover:text-red-700 cursor-pointer"
                  >
                    <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Sign Out</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onOpenAuthModal();
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-lg border border-zinc-300 bg-white py-2.5 text-xs font-semibold text-zinc-950 hover:bg-zinc-50 cursor-pointer"
                >
                  <LogIn className="h-4 w-4" aria-hidden="true" />
                  <span>Sign In / Cloud Sync</span>
                </button>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-zinc-200 bg-white/95 px-4 backdrop-blur-md sm:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg p-2 text-zinc-700 hover:bg-zinc-100 hover:text-zinc-950 lg:hidden cursor-pointer"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            <div className="flex min-w-0 items-center gap-2 text-sm">
              <span className="hidden text-zinc-500 sm:inline">Workspace</span>
              <span className="hidden text-zinc-300 sm:inline" aria-hidden="true">/</span>
              <span className="truncate font-semibold text-zinc-950">
                {VIEW_TITLES[activeView]}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onStartNewScan()}
            className="inline-flex items-center gap-2 rounded-lg bg-[#09090B] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#27272A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>New Scan</span>
          </button>
        </header>

        <main className="flex-1 px-4 py-7 sm:px-8 lg:py-9">
          <div className="mx-auto max-w-6xl animate-fade-up">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
