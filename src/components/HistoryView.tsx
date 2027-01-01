import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Search,
  Trash2,
} from 'lucide-react';
import type { RiskLevel, ScanRecord, ScanType } from '../types/scan';
import { filterScanHistory } from '../utils/scamRules';
import { sanitizeReportField } from '../utils/textSanitizer';
import { RiskIndicator, ScanTypeText } from './RiskVisuals';

interface HistoryViewProps {
  scans: ScanRecord[];
  onOpenReport: (scan: ScanRecord) => void;
  onDeleteScan: (id: string) => void;
  onClearAll: () => void;
  onStartNewScan: () => void;
}

const RISK_FILTERS: Array<RiskLevel | 'All'> = ['All', 'Critical', 'High', 'Medium', 'Low'];

export function HistoryView({
  scans,
  onOpenReport,
  onDeleteScan,
  onClearAll,
  onStartNewScan,
}: HistoryViewProps) {
  const [query, setQuery] = useState('');
  const [riskFilter, setRiskFilter] = useState<RiskLevel | 'All'>('All');
  const [typeFilter, setTypeFilter] = useState<ScanType | 'all'>('all');
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const filteredScans = useMemo(
    () => filterScanHistory(scans, { query, riskFilter, typeFilter }),
    [scans, query, riskFilter, typeFilter]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-zinc-950 sm:text-3xl">
            Scan History
          </h1>
          <p className="mt-1.5 text-sm text-zinc-600">
            Search, filter, reopen, or remove past assessments stored in your workspace.
          </p>
        </div>

        {scans.length > 0 && (
          <button
            type="button"
            onClick={() => setConfirmClearOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-950 hover:border-red-300 hover:bg-red-50 hover:text-red-700 transition-colors cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Clear History</span>
          </button>
        )}
      </div>

      {/* Custom Confirmation Dialog (no window.confirm) */}
      {confirmClearOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="clear-history-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/40 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 shadow-xl">
            <h2 id="clear-history-title" className="font-display text-lg font-semibold text-zinc-950">
              Clear all scan history?
            </h2>
            <p className="mt-2 text-sm text-zinc-600">
              This removes all {scans.length} saved report(s) from your current history. This action cannot be undone.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmClearOpen(false)}
                className="rounded-lg border border-zinc-300 bg-white px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-zinc-50 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onClearAll();
                  setConfirmClearOpen(false);
                }}
                className="rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 transition-colors cursor-pointer"
              >
                Delete All Scans
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Search & Filters */}
      <div className="glass-panel flex flex-col gap-4 rounded-2xl p-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by title, company, URL, or file…"
            aria-label="Search scan history"
            className="w-full rounded-lg border border-zinc-300 bg-white py-2 pl-10 pr-4 text-sm text-zinc-950 placeholder-zinc-500 focus:border-zinc-950 focus:outline-none focus:ring-2 focus:ring-black"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex flex-wrap items-center gap-1 rounded-lg border border-zinc-200 bg-zinc-50 p-1">
            {RISK_FILTERS.map((level) => (
              <button
                key={level}
                type="button"
                onClick={() => setRiskFilter(level)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  riskFilter === level
                    ? 'bg-[#09090B] text-white'
                    : 'text-zinc-600 hover:text-zinc-950'
                }`}
              >
                {level}
              </button>
            ))}
          </div>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as ScanType | 'all')}
            aria-label="Filter by scan type"
            className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs font-medium text-zinc-950 focus:border-zinc-950 focus:outline-none focus:ring-2 focus:ring-black"
          >
            <option value="all">All Types</option>
            <option value="message">Message &amp; JD</option>
            <option value="document">Offer Document</option>
            <option value="url">Job URL</option>
          </select>
        </div>
      </div>

      {/* Results List */}
      <div className="glass-panel overflow-hidden rounded-2xl">
        {scans.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <h2 className="font-display text-base font-semibold text-zinc-950">
              Your scan history is empty
            </h2>
            <p className="mt-1.5 max-w-md text-sm text-zinc-600">
              Completed analyses will be stored here so you can reopen reports or export findings anytime.
            </p>
            <button
              type="button"
              onClick={onStartNewScan}
              className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#09090B] px-4 py-2 text-sm font-semibold text-white hover:bg-[#27272A] transition-colors cursor-pointer"
            >
              <span>Launch Smart Scanner</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        ) : filteredScans.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-sm text-zinc-600">No scans match your current search or filter.</p>
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setRiskFilter('All');
                setTypeFilter('all');
              }}
              className="mt-3 text-xs font-semibold text-zinc-950 hover:underline cursor-pointer"
            >
              Reset filters
            </button>
          </div>
        ) : (
          <>
            {/* Mobile Card List */}
            <ul className="divide-y divide-zinc-200 md:hidden">
              {filteredScans.map((scan) => (
                <li key={scan.id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold text-zinc-950 text-sm leading-snug">
                        {sanitizeReportField(scan.title, 'Recruitment Risk Assessment')}
                      </p>
                      <p className="mt-0.5 text-xs text-zinc-600 break-all">
                        {sanitizeReportField(scan.subjectLabel, 'Submitted Lead')}
                        {scan.isSample ? ' · Sample' : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      aria-label={`Delete scan "${scan.title}"`}
                      onClick={() => onDeleteScan(scan.id)}
                      className="rounded-md p-1.5 text-zinc-500 hover:bg-red-50 hover:text-red-700 transition-colors shrink-0 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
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
              <table className="w-full min-w-[700px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-zinc-200 bg-zinc-50 text-xs font-medium text-zinc-600">
                    <th className="px-6 py-3.5">Subject</th>
                    <th className="px-4 py-3.5">Type</th>
                    <th className="px-4 py-3.5">Risk Level</th>
                    <th className="px-4 py-3.5 text-right">Score</th>
                    <th className="px-4 py-3.5 text-right">Date</th>
                    <th className="px-6 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200">
                  {filteredScans.map((scan) => (
                    <tr key={scan.id} className="transition-colors hover:bg-zinc-50">
                      <td className="px-6 py-4">
                        <p className="truncate max-w-[300px] font-semibold text-zinc-950">
                          {sanitizeReportField(scan.title, 'Recruitment Risk Assessment')}
                        </p>
                        <p className="mt-0.5 truncate max-w-[300px] text-xs text-zinc-600">
                          {sanitizeReportField(scan.subjectLabel, 'Submitted Lead')}
                          {scan.isSample ? ' · Sample' : ''}
                        </p>
                      </td>
                      <td className="px-4 py-4 text-xs">
                        <ScanTypeText type={scan.type} />
                      </td>
                      <td className="px-4 py-4">
                        <RiskIndicator level={scan.riskLevel} compact />
                      </td>
                      <td className="px-4 py-4 text-right font-mono text-sm font-semibold text-zinc-950 tabular-nums">
                        {scan.riskScore}
                      </td>
                      <td className="px-4 py-4 text-right font-mono text-xs text-zinc-600 tabular-nums whitespace-nowrap">
                        {new Date(scan.createdAt).toLocaleDateString(undefined, {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="inline-flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => onOpenReport(scan)}
                            className="text-xs font-semibold text-zinc-950 hover:underline underline-offset-4 transition-colors cursor-pointer whitespace-nowrap"
                          >
                            Open Report
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete scan "${scan.title}"`}
                            onClick={() => onDeleteScan(scan.id)}
                            className="rounded-md p-1.5 text-zinc-500 hover:bg-red-50 hover:text-red-700 transition-colors cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
