import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, ShieldCheck, X } from 'lucide-react';
import type {
  AccountStatus,
  AppUser,
  FlaggedPattern,
  ManagedUserRecord,
  PatternStatus,
} from './types/auth';
import type { AppView, ScanRecord, ScanType } from './types/scan';
import {
  signInAsDemoRole,
  signOutUser,
  subscribeToAuth,
  subscribeToUserAccountStatus,
} from './services/authService';
import {
  getActiveScanRepository,
  getUnsyncedLocalScans,
  localScanRepository,
  syncLocalScansToCloud,
} from './services/scanRepository';
import {
  deleteFlaggedPattern,
  listAllFlaggedPatterns,
  listApprovedPatterns,
  submitFlaggedPattern,
  updatePatternModerationStatus,
} from './services/patternRepository';
import {
  deleteUserAndScans,
  listAllUsers,
  setUserAccountStatus,
} from './services/userRepository';
import { LandingPage } from './components/LandingPage';
import { WorkspaceShell } from './components/WorkspaceShell';
import { DashboardView } from './components/DashboardView';
import { SmartScannerView } from './components/SmartScannerView';
import { ReportView } from './components/ReportView';
import { HistoryView } from './components/HistoryView';
import { ProfileView } from './components/ProfileView';
import { AdminDashboardView } from './components/AdminDashboardView';
import { AuthModal } from './components/AuthModal';
import { ExtensionCompanionModal } from './components/ExtensionCompanionModal';
import { SuspendedScreen } from './components/SuspendedScreen';
import {
  parseExtensionHandoff,
  SAMPLE_EXTENSION_HANDOFF,
  stripExtensionQueryParams,
  type ExtensionHandoffPayload,
} from './utils/extensionHandoff';

export default function App() {
  const [initialHandoff] = useState<ExtensionHandoffPayload | null>(() => {
    if (typeof window === 'undefined') return null;
    return parseExtensionHandoff(window.location.search);
  });

  const [view, setView] = useState<AppView>(() => {
    if (initialHandoff) {
      return 'scanner';
    }
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') {
        return 'dashboard';
      }
    }
    return 'landing';
  });

  const [currentUser, setCurrentUser] = useState<AppUser | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalReason, setAuthModalReason] = useState<string | undefined>(undefined);
  const [extensionModalOpen, setExtensionModalOpen] = useState(false);
  const [extensionImport, setExtensionImport] = useState<ExtensionHandoffPayload | null>(
    initialHandoff
  );

  const [scannerTab, setScannerTab] = useState<ScanType>(initialHandoff?.targetTab ?? 'message');
  const [scannerMountKey, setScannerMountKey] = useState(0);
  const [scans, setScans] = useState<ScanRecord[]>([]);
  const [unsyncedLocalCount, setUnsyncedLocalCount] = useState(0);
  const [isSyncing, setIsSyncing] = useState(false);
  const [activeReport, setActiveReport] = useState<ScanRecord | null>(null);
  const [previousView, setPreviousView] = useState<Exclude<AppView, 'landing' | 'report'>>('dashboard');

  const [approvedAlerts, setApprovedAlerts] = useState<FlaggedPattern[]>([]);
  const [allPatterns, setAllPatterns] = useState<FlaggedPattern[]>([]);
  const [managedUsers, setManagedUsers] = useState<ManagedUserRecord[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [usersError, setUsersError] = useState<string | null>(null);
  const [cloudError, setCloudError] = useState<string | null>(null);

  const activeRepo = useMemo(
    () => getActiveScanRepository(currentUser?.uid, Boolean(currentUser?.isDemo)),
    [currentUser?.uid, currentUser?.isDemo]
  );

  // Clean extension handoff query parameters once imported so refreshes do not re-trigger
  useEffect(() => {
    if (typeof window === 'undefined' || !initialHandoff) return;
    const cleaned = stripExtensionQueryParams(window.location.href);
    window.history.replaceState({}, document.title, cleaned);
  }, [initialHandoff]);

  // Subscribe to Auth state (Live Firebase Auth or Local Demo Mode)
  useEffect(() => {
    const unsubscribe = subscribeToAuth((user) => {
      setCurrentUser(user);
    });
    return () => unsubscribe();
  }, []);

  // Real-time listener on users/{uid} so suspension takes effect immediately
  useEffect(() => {
    if (!currentUser || currentUser.isDemo) return;
    const unsubscribe = subscribeToUserAccountStatus(currentUser.uid, (status) => {
      setCurrentUser((prev) => {
        if (!prev || prev.uid !== currentUser.uid) return prev;
        if (prev.status === status) return prev;
        return { ...prev, status };
      });
    });
    return () => unsubscribe();
  }, [currentUser?.uid, currentUser?.isDemo]);

  // Load scans whenever active repository (user/guest) changes
  const refreshScans = useCallback(async () => {
    try {
      const records = await activeRepo.list();
      setScans(records);
      setCloudError(null);
      if (currentUser) {
        const unsynced = await getUnsyncedLocalScans(records);
        setUnsyncedLocalCount(unsynced.length);
      } else {
        setUnsyncedLocalCount(0);
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to load scans from Cloud Firestore.';
      console.warn('[JobShield Scans Load]', message);
      // Do not leave stale guest/local scans visible when cloud access fails.
      if (currentUser) {
        setScans([]);
        setUnsyncedLocalCount(0);
        setCloudError(message);
      }
    }
  }, [activeRepo, currentUser]);

  useEffect(() => {
    void refreshScans();
  }, [refreshScans]);

  // Load public approved alerts and (for admins) full moderation queue
  const refreshPatterns = useCallback(async () => {
    const approved = await listApprovedPatterns();
    setApprovedAlerts(approved);
    if (currentUser?.role === 'admin' && currentUser.status !== 'suspended') {
      try {
        const all = await listAllFlaggedPatterns();
        setAllPatterns(all);
      } catch (err) {
        console.warn('[JobShield Moderation Load]', err);
      }
    } else {
      setAllPatterns([]);
    }
  }, [currentUser?.role, currentUser?.status]);

  useEffect(() => {
    void refreshPatterns();
  }, [refreshPatterns]);

  // Load registered users list for Admin Dashboard -> Users tab
  const refreshUsers = useCallback(async () => {
    if (currentUser?.role !== 'admin' || currentUser.status === 'suspended') {
      setManagedUsers([]);
      setUsersError(null);
      return;
    }
    setUsersLoading(true);
    setUsersError(null);
    try {
      const records = await listAllUsers();
      setManagedUsers(records);
    } catch (err) {
      setUsersError(
        err instanceof Error ? err.message : 'Unable to load registered users.'
      );
    } finally {
      setUsersLoading(false);
    }
  }, [currentUser?.role, currentUser?.status]);

  useEffect(() => {
    void refreshUsers();
  }, [refreshUsers]);

  const pendingModerationCount = useMemo(
    () => allPatterns.filter((p) => p.status === 'pending').length,
    [allPatterns]
  );

  const openAuthModal = (reason?: string) => {
    setAuthModalReason(reason);
    setAuthModalOpen(true);
  };

  const handleAuthenticated = (user: AppUser) => {
    setCurrentUser(user);
    setAuthModalOpen(false);
    setAuthModalReason(undefined);
    if (view === 'landing') {
      setView('dashboard');
    }
  };

  const handleContinueAsGuest = () => {
    setAuthModalOpen(false);
    setAuthModalReason(undefined);
    if (view === 'landing') {
      setView('dashboard');
    }
  };

  const handleSignOut = async () => {
    try {
      await signOutUser();
      setCurrentUser(null);
      setCloudError(null);
      if (view === 'admin') {
        setView('dashboard');
      }
    } catch (err) {
      setCloudError(err instanceof Error ? err.message : 'Unable to sign out right now.');
    }
  };

  const handleSwitchToDemoAdmin = async () => {
    const admin = await signInAsDemoRole('admin');
    setCurrentUser(admin);
  };

  const handleLaunchWorkspace = (initialTab?: ScanType) => {
    if (initialTab) {
      setExtensionImport(null);
      setScannerTab(initialTab);
      setScannerMountKey((k) => k + 1);
      setView('scanner');
    } else {
      setView('dashboard');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavigate = (nextView: AppView) => {
    setView(nextView);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleStartScan = (tab: ScanType = 'message') => {
    setExtensionImport(null);
    setScannerTab(tab);
    setScannerMountKey((k) => k + 1);
    setView('scanner');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleTestExtensionHandoff = () => {
    const simulated: ExtensionHandoffPayload = {
      ...SAMPLE_EXTENSION_HANDOFF,
      id: `ext-demo-${Date.now()}`,
    };
    setExtensionModalOpen(false);
    setExtensionImport(simulated);
    setScannerTab('message');
    setScannerMountKey((k) => k + 1);
    setView('scanner');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleScanComplete = async (record: ScanRecord) => {
    try {
      await activeRepo.save(record);
      await refreshScans();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Scan finished, but could not be saved to Cloud Firestore.';
      setCloudError(message);
    }
    setPreviousView('scanner');
    setActiveReport(record);
    setView('report');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenReport = (scan: ScanRecord, from: Exclude<AppView, 'landing' | 'report'>) => {
    setPreviousView(from);
    setActiveReport(scan);
    setView('report');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteScan = async (id: string) => {
    try {
      await activeRepo.remove(id);
      await refreshScans();
      if (activeReport?.id === id) {
        setActiveReport(null);
        setView('history');
      }
    } catch (err) {
      setCloudError(err instanceof Error ? err.message : 'Could not delete scan from Cloud Firestore.');
    }
  };

  const handleClearAll = async (): Promise<void> => {
    try {
      await activeRepo.clearAll();
      if (!currentUser) {
        await localScanRepository.clearAll();
      }
      await refreshScans();
      setActiveReport(null);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Could not clear scans from Cloud Firestore.';
      setCloudError(message);
      throw new Error(message);
    }
  };

  const handleSyncLocalToCloud = async (): Promise<void> => {
    if (!currentUser) return;
    setIsSyncing(true);
    try {
      await syncLocalScansToCloud(activeRepo, scans);
      await refreshScans();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Could not sync local scans to Cloud Firestore.';
      setCloudError(message);
      throw new Error(message);
    } finally {
      setIsSyncing(false);
    }
  };

  const handleFlagPattern = async (pattern: FlaggedPattern) => {
    await submitFlaggedPattern(pattern);
    await refreshPatterns();
  };

  const handleModeratePattern = async (id: string, status: PatternStatus) => {
    if (!currentUser) return;
    await updatePatternModerationStatus(id, status, currentUser.email);
    await refreshPatterns();
  };

  const handleDeletePattern = async (id: string) => {
    await deleteFlaggedPattern(id);
    await refreshPatterns();
  };

  const handleToggleUserStatus = async (targetUid: string, nextStatus: AccountStatus) => {
    if (!currentUser) return;
    await setUserAccountStatus(targetUid, nextStatus, currentUser.uid);
    await refreshUsers();
  };

  const handleDeleteUser = async (targetUid: string) => {
    if (!currentUser) return;
    await deleteUserAndScans(targetUid, currentUser.uid);
    await refreshUsers();
  };

  // Real-time suspension enforcement: immediately block workspace and landing access
  if (currentUser?.status === 'suspended') {
    return (
      <SuspendedScreen
        user={currentUser}
        onSignOut={() => {
          void handleSignOut();
        }}
      />
    );
  }

  if (view === 'landing') {
    return (
      <>
        <LandingPage
          onLaunch={handleLaunchWorkspace}
          onOpenAuth={() => openAuthModal()}
          onOpenExtension={() => setExtensionModalOpen(true)}
          signedInEmail={currentUser?.email ?? null}
        />
        <AuthModal
          open={authModalOpen}
          onClose={() => setAuthModalOpen(false)}
          onAuthenticated={handleAuthenticated}
          onContinueAsGuest={handleContinueAsGuest}
          reason={authModalReason}
        />
        <ExtensionCompanionModal
          open={extensionModalOpen}
          onClose={() => setExtensionModalOpen(false)}
          onTestHandoff={handleTestExtensionHandoff}
        />
      </>
    );
  }

  return (
    <>
      <WorkspaceShell
        activeView={view}
        user={currentUser}
        onNavigate={handleNavigate}
        onStartNewScan={handleStartScan}
        onOpenAuthModal={() => openAuthModal()}
        onOpenExtensionModal={() => setExtensionModalOpen(true)}
        onSignOut={() => {
          void handleSignOut();
        }}
        historyCount={scans.length}
        pendingModerationCount={pendingModerationCount}
      >
        {cloudError && (
          <div
            role="alert"
            className="mb-6 flex items-start justify-between gap-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3.5 text-sm text-amber-900 shadow-sm"
          >
            <div className="flex min-w-0 items-start gap-3">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
              <div className="min-w-0">
                <p className="font-semibold text-amber-950">Cloud Firestore access issue</p>
                <p className="mt-0.5 text-xs leading-relaxed text-amber-800">{cloudError}</p>
                {currentUser?.role === 'admin' && view !== 'admin' && /rules|permission/i.test(cloudError) && (
                  <button
                    type="button"
                    onClick={() => handleNavigate('admin')}
                    className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-950 hover:underline transition-colors cursor-pointer"
                  >
                    <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Open Admin Dashboard to copy firestore.rules</span>
                  </button>
                )}
              </div>
            </div>
            <button
              type="button"
              aria-label="Dismiss cloud error"
              onClick={() => setCloudError(null)}
              className="shrink-0 rounded-lg p-1 text-amber-800 hover:bg-amber-100 hover:text-amber-950 transition-colors cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {view === 'dashboard' && (
          <DashboardView
            user={currentUser}
            scans={scans}
            approvedAlerts={approvedAlerts}
            unsyncedLocalCount={unsyncedLocalCount}
            isSyncing={isSyncing}
            onSyncLocalToCloud={() => {
              void handleSyncLocalToCloud().catch(() => {
                // Error already surfaced via cloudError banner.
              });
            }}
            onStartScan={handleStartScan}
            onOpenReport={(scan) => handleOpenReport(scan, 'dashboard')}
            onOpenHistory={() => handleNavigate('history')}
          />
        )}

        {view === 'scanner' && (
          <SmartScannerView
            key={scannerMountKey}
            initialTab={scannerTab}
            extensionImport={extensionImport}
            onScanComplete={handleScanComplete}
          />
        )}

        {view === 'report' && activeReport && (
          <ReportView
            key={activeReport.id}
            scan={activeReport}
            user={currentUser}
            onBack={() => handleNavigate(previousView)}
            onNewScan={() => handleStartScan(activeReport.type)}
            onOpenAuthModal={(reason) => openAuthModal(reason)}
            onFlagPattern={handleFlagPattern}
          />
        )}

        {view === 'history' && (
          <HistoryView
            scans={scans}
            onOpenReport={(scan) => handleOpenReport(scan, 'history')}
            onDeleteScan={(id) => {
              void handleDeleteScan(id);
            }}
            onClearAll={() => {
              void handleClearAll().catch(() => {
                // Error already surfaced via cloudError banner.
              });
            }}
            onStartNewScan={() => handleStartScan('message')}
          />
        )}

        {view === 'profile' && (
          <ProfileView
            user={currentUser}
            scans={scans}
            unsyncedLocalCount={unsyncedLocalCount}
            onSyncLocalToCloud={handleSyncLocalToCloud}
            onDeleteAllScans={handleClearAll}
            onOpenAuthModal={() => openAuthModal()}
            onSignOut={handleSignOut}
          />
        )}

        {view === 'admin' && (
          <AdminDashboardView
            user={currentUser}
            patterns={allPatterns}
            managedUsers={managedUsers}
            usersLoading={usersLoading}
            usersError={usersError}
            onRefreshUsers={refreshUsers}
            onToggleUserStatus={handleToggleUserStatus}
            onDeleteUser={handleDeleteUser}
            onModerate={handleModeratePattern}
            onDeletePattern={handleDeletePattern}
            onReturnToDashboard={() => handleNavigate('dashboard')}
            onSwitchToDemoAdmin={handleSwitchToDemoAdmin}
          />
        )}
      </WorkspaceShell>

      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={handleAuthenticated}
        onContinueAsGuest={handleContinueAsGuest}
        reason={authModalReason}
      />
      <ExtensionCompanionModal
        open={extensionModalOpen}
        onClose={() => setExtensionModalOpen(false)}
        onTestHandoff={handleTestExtensionHandoff}
      />
    </>
  );
}
