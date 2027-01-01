import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CloudUpload,
  FileSearch,
  Globe,
  MessageSquareText,
  ScanSearch,
  ShieldCheck,
} from 'lucide-react';
import type { AppUser, FlaggedPattern } from '../types/auth';
import type { ScanRecord } from '../types/scan';
import { computeDashboardStats } from '../utils/scamRules';
import { sanitizeReportField } from '../utils/textSanitizer';
import { RiskIndicator, ScanTypeText } from './RiskVisuals';
import { TrendingAlertsPanel } from './TrendingAlertsPanel';

interface DashboardViewProps {
  user: AppUser | null;
  scans: ScanRecord[];
  approvedAlerts: FlaggedPattern[];
  unsyncedLocalCount: number;
  isSyncing: boolean;
  onSyncLocalToCloud: () => void;
  onStartScan: (tab: 'message' | 'document' | 'url') => void;
  onOpenReport: (scan: ScanRecord) => void;
  onOpenHistory: () => void;
}

export function DashboardView({
  user,
  scans,
  approvedAlerts,
  unsyncedLocalCount,
  isSyncing,
  onSyncLocalToCloud,
  onStartScan,
  onOpenReport,
  onOpenHistory,
}: DashboardViewProps) {
  const stats = computeDashboardStats(scans);
  const recentScans = scans.slice(0, 6);

  return (
    <div className="space-y-8">
      {/* Intro Heading */}
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-zinc-950 sm:text-3xl">
          Dashboard Overview
        </h1>
        <p className="mt-1.5 text-sm text-zinc-600">
          Review your recent recruitment risk checks or launch a new message, offer letter, or URL scan.
        </p>
      </div>

      {/* Sync Local Scans Banner */}
      {user && unsyncedLocalCount > 0 && (
        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-zinc-300 bg-zinc-50 p-5 shadow-sm sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#09090B] text-white">
              <CloudUpload className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <p className="text-sm font-semibold text-zinc-950">
                {unsyncedLocalCount} local scan{unsyncedLocalCount === 1 ? '' : 's'} ready to sync
              </p>
              <p className="mt-0.5 text-xs text-zinc-600">
                Move scans saved before signing in into your {user.isDemo ? 'demo cloud' : 'Cloud Firestore'} account.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={isSyncing}
            onClick={onSyncLocalToCloud}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#09090B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#27272A] transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            <CloudUpload className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{isSyncing ? 'Syncing…' : 'Sync Local Scans to Cloud'}</span>
          </button>
        </div>
      )}

      {/* KPI Strip */}
      <section aria-label="Scan summary statistics" className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="glass-panel rounded-2xl p-6">
          <p className="text-xs font-medium text-zinc-500">Total Scans</p>
          <p className="mt-3 font-mono text-3xl font-semibold text-zinc-950 tabular-nums">
            {stats.totalScans}
          </p>
          <p className="mt-1.5 text-xs text-zinc-600">
            Stored {user ? 'in workspace' : 'locally'} · {stats.lowRiskCount} low risk
          </p>
        </div>

        <div className="glass-panel rounded-2xl p-6">
          <p className="text-xs font-medium text-zinc-500">High / Critical Alerts</p>
          <p className={`mt-3 font-mono text-3xl font-semibold tabular-nums ${stats.highOrCriticalCount > 0 ? 'text-red-700' : 'text-zinc-950'}`}>
            {stats.highOrCriticalCount}
          </p>
          <p className="mt-1.5 text-xs text-zinc-600">
            Flagged for elevated caution
          </p>
        </div>

        <div className="glass-panel rounded-2xl p-6">
          <p className="text-xs font-medium text-zinc-500">Avg Risk Score</p>
          <div className="mt-3 flex items-baseline gap-1.5">
            <span className="font-mono text-3xl font-semibold text-zinc-950 tabular-nums">
              {stats.avgRiskScore}
            </span>
            <span className="font-mono text-sm text-zinc-500 tabular-nums">/ 100</span>
          </div>
          <p className="mt-1.5 text-xs text-zinc-600">
            Hybrid rule + AI weighted index
          </p>
        </div>
      </section>

      {/* Quick Launch Cards */}
      <section aria-label="Quick launch scanners">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-display text-lg font-semibold text-zinc-950">Quick Launch</h2>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
          <button
            type="button"
            onClick={() => onStartScan('message')}
            className="glass-panel group flex h-full flex-col items-start rounded-2xl p-6 text-left transition-colors hover:border-zinc-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black cursor-pointer"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-zinc-100 text-zinc-950 border border-zinc-200">
              <MessageSquareText className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 className="mt-4 font-display text-base font-semibold text-zinc-950">
              Message &amp; JD Scanner
            </h3>
            <p className="mt-1.5 flex-1 text-sm leading-relaxed text-zinc-600">
              Paste recruiter emails, WhatsApp/Telegram texts, LinkedIn DMs, or job descriptions.
            </p>
            <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-zinc-950 group-hover:translate-x-0.5 transition-transform">
              <span>Analyze Text</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </span>
          </button>

          <button
            type="button"
            onClick={() => onStartScan('document')}
            className="glass-panel group flex h-full flex-col items-start rounded-2xl p-6 text-left transition-colors hover:border-zinc-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black cursor-pointer"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-zinc-100 text-zinc-950 border border-zinc-200">
              <FileSearch className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 className="mt-4 font-display text-base font-semibold text-zinc-950">
              Offer Letter Scanner
            </h3>
            <p className="mt-1.5 flex-1 text-sm leading-relaxed text-zinc-600">
              Upload PDF or image offer letters (&lt;10 MB) for visual and textual inspection.
            </p>
            <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-zinc-950 group-hover:translate-x-0.5 transition-transform">
              <span>Upload Document</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </span>
          </button>

          <button
            type="button"
            onClick={() => onStartScan('url')}
            className="glass-panel group flex h-full flex-col items-start rounded-2xl p-6 text-left transition-colors hover:border-zinc-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black cursor-pointer"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-zinc-100 text-zinc-950 border border-zinc-200">
              <Globe className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 className="mt-4 font-display text-base font-semibold text-zinc-950">
              URL &amp; Domain Verifier
            </h3>
            <p className="mt-1.5 flex-1 text-sm leading-relaxed text-zinc-600">
              Verify job links, company career presence, and recruiter email domain alignment.
            </p>
            <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-zinc-950 group-hover:translate-x-0.5 transition-transform">
              <span>Verify URL</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </span>
          </button>
        </div>
      </section>

      {/* Recent Scan History */}
      <section aria-label="Recent scans">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-display text-lg font-semibold text-zinc-950">Recent Scans</h2>
          {scans.length > 0 && (
            <button
              type="button"
              onClick={onOpenHistory}
              className="text-sm font-semibold text-zinc-950 hover:underline underline-offset-4 transition-colors cursor-pointer whitespace-nowrap"
            >
              View all ({scans.length})
            </button>
          )}
        </div>

        <div className="mt-4 glass-panel overflow-hidden rounded-2xl">
          {recentScans.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-full border border-zinc-200 bg-zinc-100 text-zinc-600">
                <ScanSearch className="h-6 w-6" aria-hidden="true" />
              </div>
              <h3 className="mt-4 font-display text-base font-semibold text-zinc-950">
                No scans yet
              </h3>
              <p className="mt-1.5 max-w-md text-sm text-zinc-600">
                Run your first recruitment message, offer letter, or URL scan to view risk indicators and save reports here.
              </p>
              <button
                type="button"
                onClick={() => onStartScan('message')}
                className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#09090B] px-4 py-2 text-sm font-semibold text-white hover:bg-[#27272A] transition-colors cursor-pointer"
              >
                <span>Start First Scan</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <>
              {/* Mobile Card List */}
              <ul className="divide-y divide-zinc-200 md:hidden">
                {recentScans.map((scan) => (
                  <li key={scan.id} className="p-4 space-y-3">
                    <div>
                      <p className="font-semibold text-zinc-950 text-sm leading-snug">
                        {sanitizeReportField(scan.title, 'Recruitment Risk Assessment')}
                      </p>
                      <p className="mt-0.5 text-xs text-zinc-600 break-all">
                        {sanitizeReportField(scan.subjectLabel, 'Submitted Lead')}
                        {scan.isSample ? ' · Sample' : ''}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <RiskIndicator level={scan.riskLevel} compact />
                      <span className="font-mono font-semibold text-zinc-950 tabular-nums">
                        {scan.riskScore} / 100
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3 pt-1">
                      <span className="text-xs text-zinc-600">
                        <ScanTypeText type={scan.type} />
                      </span>
                      <button
                        type="button"
                        onClick={() => onOpenReport(scan)}
                        className="text-xs font-semibold text-zinc-950 hover:underline cursor-pointer"
                      >
                        Open Report
                      </button>
                    </div>
                  </li>
                ))}
              </ul>

              {/* Desktop Table */}
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full min-w-[680px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-zinc-200 bg-zinc-50 text-xs font-medium text-zinc-600">
                      <th className="px-6 py-3.5">Subject</th>
                      <th className="px-4 py-3.5">Type</th>
                      <th className="px-4 py-3.5">Risk Level</th>
                      <th className="px-4 py-3.5 text-right">Score</th>
                      <th className="px-4 py-3.5 text-right">Scanned</th>
                      <th className="px-6 py-3.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200">
                    {recentScans.map((scan) => (
                      <tr
                        key={scan.id}
                        className="transition-colors hover:bg-zinc-50"
                      >
                        <td className="px-6 py-3.5">
                          <div className="min-w-0">
                            <p className="truncate max-w-[290px] font-semibold text-zinc-950">
                              {sanitizeReportField(scan.title, 'Recruitment Risk Assessment')}
                            </p>
                            <p className="mt-0.5 truncate max-w-[290px] text-xs text-zinc-600">
                              {sanitizeReportField(scan.subjectLabel, 'Submitted Lead')}
                              {scan.isSample ? ' · Sample' : ''}
                            </p>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-xs">
                          <ScanTypeText type={scan.type} />
                        </td>
                        <td className="px-4 py-3.5">
                          <RiskIndicator level={scan.riskLevel} compact />
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono text-sm font-semibold text-zinc-950 tabular-nums">
                          {scan.riskScore}
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono text-xs text-zinc-600 tabular-nums whitespace-nowrap">
                          {new Date(scan.createdAt).toLocaleDateString(undefined, {
                            month: 'short',
                            day: 'numeric',
                          })}
                        </td>
                        <td className="px-6 py-3.5 text-right">
                          <button
                            type="button"
                            onClick={() => onOpenReport(scan)}
                            className="text-xs font-semibold text-zinc-950 hover:underline underline-offset-4 transition-colors cursor-pointer whitespace-nowrap"
                          >
                            Open Report
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </section>

      {/* Trending Scam Alerts (approved anonymized patterns) */}
      <TrendingAlertsPanel
        alerts={approvedAlerts}
        onStartScan={() => onStartScan('message')}
      />

      {/* Quiet Safety Notice */}
      <div className="flex items-start gap-3 rounded-xl border border-zinc-200 bg-white px-5 py-4 text-xs leading-relaxed text-zinc-600">
        {stats.highOrCriticalCount > 0 ? (
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
        ) : (
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-zinc-950" aria-hidden="true" />
        )}
        <p>
          Reports evaluate risk indicators objectively and never prove legitimacy or fraud on their own. Scans are saved securely using a modular repository ready for cloud sync.
        </p>
      </div>
    </div>
  );
}
