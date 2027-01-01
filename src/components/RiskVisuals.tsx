import React, { useEffect, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  FileText,
  Globe,
  Info,
  MessageSquareText,
} from 'lucide-react';
import type { RiskLevel, ScanType, Severity } from '../types/scan';

export function getRiskMeta(level: RiskLevel): {
  label: string;
  color: string;
  stroke: string;
  surface: string;
  border: string;
  Icon: typeof CheckCircle2;
} {
  switch (level) {
    case 'Critical':
      return {
        label: 'Critical Risk',
        color: 'text-red-700',
        stroke: '#DC2626',
        surface: 'bg-red-50',
        border: 'border-red-200',
        Icon: AlertOctagon,
      };
    case 'High':
      return {
        label: 'High Risk',
        color: 'text-red-700',
        stroke: '#DC2626',
        surface: 'bg-red-50',
        border: 'border-red-200',
        Icon: AlertTriangle,
      };
    case 'Medium':
      return {
        label: 'Medium Risk',
        color: 'text-amber-700',
        stroke: '#D97706',
        surface: 'bg-amber-50',
        border: 'border-amber-200',
        Icon: Info,
      };
    case 'Low':
    default:
      return {
        label: 'Low Risk',
        color: 'text-emerald-700',
        stroke: '#059669',
        surface: 'bg-emerald-50',
        border: 'border-emerald-200',
        Icon: CheckCircle2,
      };
  }
}

export function getSeverityMeta(severity: Severity): {
  label: string;
  color: string;
  dotColor: string;
  surface: string;
  border: string;
} {
  switch (severity) {
    case 'critical':
      return {
        label: 'Critical',
        color: 'text-red-700',
        dotColor: 'bg-red-600',
        surface: 'bg-red-50',
        border: 'border-red-200',
      };
    case 'high':
      return {
        label: 'High',
        color: 'text-red-700',
        dotColor: 'bg-red-600',
        surface: 'bg-red-50',
        border: 'border-red-200',
      };
    case 'medium':
      return {
        label: 'Medium',
        color: 'text-amber-700',
        dotColor: 'bg-amber-500',
        surface: 'bg-amber-50',
        border: 'border-amber-200',
      };
    case 'low':
    default:
      return {
        label: 'Low',
        color: 'text-zinc-700',
        dotColor: 'bg-zinc-500',
        surface: 'bg-zinc-100',
        border: 'border-zinc-200',
      };
  }
}

export function RiskIndicator({ level, compact = false }: { level: RiskLevel; compact?: boolean }) {
  const { label, color, surface, border, Icon } = getRiskMeta(level);
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-semibold whitespace-nowrap ${surface} ${border} ${color} ${
        compact ? 'px-2.5 py-0.5 text-xs' : 'px-3 py-1 text-sm'
      }`}
    >
      <Icon className={compact ? 'h-3 w-3 shrink-0' : 'h-4 w-4 shrink-0'} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

export function ScanTypeText({ type }: { type: ScanType }) {
  if (type === 'document') {
    return (
      <span className="inline-flex items-center gap-1.5 text-zinc-700 whitespace-nowrap">
        <FileText className="h-3.5 w-3.5 text-zinc-950 shrink-0" aria-hidden="true" />
        <span>Offer Document</span>
      </span>
    );
  }
  if (type === 'url') {
    return (
      <span className="inline-flex items-center gap-1.5 text-zinc-700 whitespace-nowrap">
        <Globe className="h-3.5 w-3.5 text-zinc-950 shrink-0" aria-hidden="true" />
        <span>Job URL</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-zinc-700 whitespace-nowrap">
      <MessageSquareText className="h-3.5 w-3.5 text-zinc-950 shrink-0" aria-hidden="true" />
      <span>Message &amp; JD</span>
    </span>
  );
}

export function RiskGauge({ score, level }: { score: number; level: RiskLevel }) {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const [animatedScore, setAnimatedScore] = useState(0);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setAnimatedScore(clamped);
      return;
    }

    let raf = 0;
    const duration = 680;
    const start = performance.now();
    const tick = (now: number) => {
      const elapsed = now - start;
      const t = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setAnimatedScore(Math.round(clamped * eased));
      if (t < 1) {
        raf = requestAnimationFrame(tick);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [clamped]);

  const radius = 66;
  const strokeWidth = 11;
  const circumference = 2 * Math.PI * radius;
  const arcFraction = 0.75; // 270 deg sweep
  const totalArc = circumference * arcFraction;
  const dashOffset = totalArc - (totalArc * animatedScore) / 100;
  const { stroke, label, color, surface, border, Icon } = getRiskMeta(level);

  return (
    <div
      className="relative flex flex-col items-center justify-center select-none"
      role="img"
      aria-label={`Risk score ${clamped} out of 100, ${label}`}
    >
      <svg viewBox="0 0 180 156" className="h-44 w-52 overflow-visible">
        <g transform="translate(90, 92) rotate(135)">
          <circle
            r={radius}
            cx={0}
            cy={0}
            fill="none"
            stroke="#E4E4E7"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={`${totalArc} ${circumference}`}
          />
          <circle
            r={radius}
            cx={0}
            cy={0}
            fill="none"
            stroke={stroke}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={`${totalArc} ${circumference}`}
            strokeDashoffset={dashOffset}
          />
        </g>
      </svg>

      <div className="pointer-events-none absolute top-[54px] flex flex-col items-center">
        <span className="font-mono text-4xl font-semibold tracking-tight text-zinc-950 tabular-nums">
          {animatedScore}
        </span>
        <span className="mt-0.5 text-xs text-zinc-500 tabular-nums">out of 100</span>
      </div>

      <div
        className={`mt-1 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${surface} ${border} ${color}`}
      >
        <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{label}</span>
      </div>
    </div>
  );
}
