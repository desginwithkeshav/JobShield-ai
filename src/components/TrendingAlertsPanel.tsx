import React from 'react';
import { ShieldAlert } from 'lucide-react';
import type { FlaggedPattern } from '../types/auth';
import { RiskIndicator } from './RiskVisuals';

interface TrendingAlertsPanelProps {
  alerts: FlaggedPattern[];
  onStartScan: () => void;
}

export function TrendingAlertsPanel({ alerts, onStartScan }: TrendingAlertsPanelProps) {
  if (alerts.length === 0) return null;

  return (
    <section aria-label="Trending scam alerts" className="glass-panel rounded-2xl p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 text-red-700 shrink-0" aria-hidden="true" />
          <h2 className="font-display text-base font-semibold text-zinc-950">
            Trending Scam Alerts
          </h2>
        </div>
        <span className="text-xs text-zinc-500">
          Approved anonymized community patterns · {alerts.length} active
        </span>
      </div>

      <ul className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
        {alerts.slice(0, 4).map((alert) => (
          <li
            key={alert.id}
            className="flex flex-col justify-between rounded-xl border border-zinc-200 bg-[#FAFAFA] p-4"
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm font-semibold text-zinc-950">{alert.category}</p>
                <RiskIndicator level={alert.riskLevel} compact />
              </div>
              <p className="mt-1 font-mono text-xs text-zinc-700 break-all">
                {alert.suspiciousDomain}
              </p>
              <p className="mt-2 text-xs leading-relaxed text-zinc-600">
                {alert.summaryNote}
              </p>
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-200 pt-2.5 text-[11px] text-zinc-500">
              <span className="font-mono tabular-nums">Score {alert.riskScore}/100</span>
              <button
                type="button"
                onClick={onStartScan}
                className="font-semibold text-zinc-950 hover:underline transition-colors cursor-pointer"
              >
                Scan similar offer
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
