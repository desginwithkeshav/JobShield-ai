import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FileDown,
  Flag,
  Info,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { AppUser, FlaggedPattern } from '../types/auth';
import type { ScanRecord } from '../types/scan';
import {
  buildAnonymizedPattern,
  inferScamCategory,
  isScanEligibleForFlagging,
  SCAM_CATEGORIES,
} from '../utils/anonymizer';
import { exportScanReportPdf } from '../utils/pdfExport';
import { formatReportMarkdown } from '../utils/scamRules';
import { sanitizeScanRecord } from '../utils/textSanitizer';
import { getSafeExternalHref } from '../utils/validators';
import { getSeverityMeta, RiskGauge, ScanTypeText } from './RiskVisuals';

interface ReportViewProps {
  scan: ScanRecord;
  user: AppUser | null;
  onBack: () => void;
  onNewScan: () => void;
  onOpenAuthModal: (reason?: string) => void;
  onFlagPattern: (pattern: FlaggedPattern) => Promise<void>;
}

export function ReportView({
  scan: rawScan,
  user,
  onBack,
  onNewScan,
  onOpenAuthModal,
  onFlagPattern,
}: ReportViewProps) {
  const scan = sanitizeScanRecord(rawScan);
  const [copied, setCopied] = useState(false);
  const [checkedSteps, setCheckedSteps] = useState<Record<number, boolean>>({});
  const [exportNote, setExportNote] = useState<string | null>(null);
  const [flagModalOpen, setFlagModalOpen] = useState(false);
  const [flagCategory, setFlagCategory] = useState<string>(() => inferScamCategory(scan));
  const [flagNote, setFlagNote] = useState('');
  const [flagSubmitting, setFlagSubmitting] = useState(false);
  const [flagSubmitted, setFlagSubmitted] = useState(false);
  const [flagError, setFlagError] = useState<string | null>(null);

  const canFlag = isScanEligibleForFlagging(scan);
  const previewPattern = canFlag
    ? buildAnonymizedPattern({
        scan,
        submittedByUid: user?.uid || 'guest',
        category: flagCategory,
        summaryNote: flagNote || undefined,
      })
    : null;

  const handleOpenFlagDialog = () => {
    if (!user) {
      onOpenAuthModal('Sign in to submit an anonymized scam pattern for moderation.');
      return;
    }
    setFlagError(null);
    setFlagModalOpen(true);
  };

  const handleSubmitFlag = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !previewPattern) return;
    setFlagSubmitting(true);
    setFlagError(null);
    try {
      await onFlagPattern(previewPattern);
      setFlagSubmitted(true);
      setFlagModalOpen(false);
      setExportNote('Anonymized pattern submitted for admin moderation.');
      setTimeout(() => setExportNote(null), 3500);
    } catch (err) {
      setFlagError(err instanceof Error ? err.message : 'Could not submit anonymized pattern.');
    } finally {
      setFlagSubmitting(false);
    }
  };

  const toggleStep = (idx: number) => {
    setCheckedSteps((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  const handleCopyReport = async () => {
    const markdown = formatReportMarkdown(scan);
    try {
      await navigator.clipboard.writeText(markdown);
      setCopied(true);
      setExportNote('Markdown report copied to clipboard.');
      setTimeout(() => {
        setCopied(false);
        setExportNote(null);
      }, 2600);
    } catch {
      setExportNote('Clipboard access blocked. Use Download Markdown instead.');
      setTimeout(() => setExportNote(null), 3200);
    }
  };

  const handleDownloadMarkdown = () => {
    const markdown = formatReportMarkdown(scan);
    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `jobshield-report-${scan.id}.md`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setExportNote('Report downloaded.');
    setTimeout(() => setExportNote(null), 2400);
  };

  const handleDownloadJson = () => {
    const blob = new Blob([JSON.stringify(scan, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `jobshield-report-${scan.id}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setExportNote('JSON data exported.');
    setTimeout(() => setExportNote(null), 2400);
  };

  const handleExportPdf = () => {
    try {
      exportScanReportPdf(scan);
      setExportNote('PDF report downloaded.');
      setTimeout(() => setExportNote(null), 2600);
    } catch {
      setExportNote('Unable to generate PDF report right now.');
      setTimeout(() => setExportNote(null), 3200);
    }
  };

  const rulePct = Math.round(scan.breakdown.clientRuleWeight * 100);
  const aiPct = Math.round(scan.breakdown.aiWeight * 100);

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-medium text-zinc-600 hover:text-zinc-950 transition-colors cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Back</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopyReport}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-950 hover:bg-zinc-50 hover:border-zinc-400 transition-colors cursor-pointer whitespace-nowrap"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Copy Report</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleDownloadMarkdown}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-950 hover:bg-zinc-50 hover:border-zinc-400 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Export .MD</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadJson}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-950 hover:bg-zinc-50 hover:border-zinc-400 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Export .JSON</span>
          </button>

          <button
            type="button"
            onClick={handleExportPdf}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#09090B] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#27272A] transition-colors cursor-pointer whitespace-nowrap"
          >
            <FileDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Export .PDF</span>
          </button>
        </div>
      </div>

      {exportNote && (
        <p role="status" className="text-right text-xs font-medium text-zinc-700">
          {exportNote}
        </p>
      )}

      {/* Hero Summary Panel with Animated Gauge */}
      <section className="glass-panel rounded-2xl p-6 sm:p-8">
        <div className="grid grid-cols-1 items-center gap-8 md:grid-cols-12">
          <div className="flex justify-center md:col-span-4">
            <RiskGauge score={scan.riskScore} level={scan.riskLevel} />
          </div>

          <div className="md:col-span-8">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-600">
              <ScanTypeText type={scan.type} />
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {new Date(scan.createdAt).toLocaleString()}
              </span>
              <span aria-hidden="true">·</span>
              <span>Confidence: {scan.confidence}</span>
              {scan.isSample && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Sample Record</span>
                </>
              )}
            </div>

            <h1 className="mt-3 font-display text-2xl font-bold tracking-tight text-zinc-950">
              {scan.title}
            </h1>
            <p className="mt-1 font-mono text-xs text-zinc-600 break-all">
              {scan.subjectLabel}
            </p>
            <p className="mt-4 text-sm leading-relaxed text-zinc-700">
              {scan.summary}
            </p>

            {canFlag && (
              <div className="mt-5">
                {flagSubmitted ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Submitted anonymized pattern for moderation review</span>
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={handleOpenFlagDialog}
                    className="inline-flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 transition-colors cursor-pointer"
                  >
                    <Flag className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Flag as Confirmed Scam Pattern (Anonymized)</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Anonymized Pattern Flagging Modal */}
      {flagModalOpen && previewPattern && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="flag-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/40 p-4 backdrop-blur-sm"
        >
          <form
            onSubmit={handleSubmitFlag}
            className="relative w-full max-w-lg rounded-2xl border border-zinc-200 bg-white p-6 shadow-xl max-h-[90vh] overflow-y-auto space-y-4"
          >
            <button
              type="button"
              aria-label="Close flag pattern modal"
              onClick={() => setFlagModalOpen(false)}
              className="absolute right-4 top-4 rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-950 cursor-pointer"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>

            <div>
              <h2 id="flag-modal-title" className="font-display text-lg font-bold text-zinc-950">
                Flag Anonymized Scam Pattern
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-zinc-600">
                Only non-PII indicators below are sent to the moderation queue. Raw messages, phone numbers, email usernames, and uploaded files are never included.
              </p>
            </div>

            {flagError && (
              <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                {flagError}
              </p>
            )}

            <div>
              <label htmlFor="flag-category" className="block text-xs font-semibold text-zinc-950">
                Scam category
              </label>
              <select
                id="flag-category"
                value={flagCategory}
                onChange={(e) => setFlagCategory(e.target.value)}
                className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-950 focus:border-zinc-950 focus:outline-none focus:ring-2 focus:ring-black"
              >
                {SCAM_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="flag-note" className="block text-xs font-semibold text-zinc-950">
                Short non-personal summary (auto-redacted)
              </label>
              <textarea
                id="flag-note"
                rows={2}
                value={flagNote}
                onChange={(e) => setFlagNote(e.target.value)}
                placeholder="Optional brief note describing the pattern (avoid personal names or numbers)…"
                className="mt-1 w-full rounded-lg border border-zinc-300 bg-white p-3 text-sm text-zinc-950 placeholder-zinc-500 focus:border-zinc-950 focus:outline-none focus:ring-2 focus:ring-black"
              />
            </div>

            <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 text-xs space-y-1.5">
              <p className="font-semibold text-zinc-950">Preview of data sent to moderation</p>
              <p className="text-zinc-700">Category: {previewPattern.category}</p>
              <p className="font-mono text-zinc-700">Suspicious domain: {previewPattern.suspiciousDomain}</p>
              <p className="font-mono text-zinc-700 tabular-nums">
                Risk score: {previewPattern.riskScore}/100 ({previewPattern.riskLevel})
              </p>
              <p className="text-zinc-600">
                Tags: {previewPattern.warningTags.join(' · ') || 'None'}
              </p>
              <p className="text-zinc-600">Note: {previewPattern.summaryNote}</p>
            </div>

            <div className="flex justify-end gap-3 pt-1">
              <button
                type="button"
                onClick={() => setFlagModalOpen(false)}
                className="rounded-lg border border-zinc-300 bg-white px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-zinc-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={flagSubmitting}
                className="rounded-lg bg-[#09090B] px-5 py-2 text-xs font-semibold text-white hover:bg-[#27272A] cursor-pointer disabled:opacity-50"
              >
                {flagSubmitting ? 'Submitting…' : 'Submit Anonymized Pattern'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Hybrid Score Breakdown */}
      <section className="glass-panel rounded-2xl p-6 sm:p-7">
        <h2 className="font-display text-lg font-semibold text-zinc-950">
          Hybrid Risk Breakdown
        </h2>
        <p className="mt-1 text-xs text-zinc-600">
          Final score combines fast deterministic rule checks with contextual AI inspection.
        </p>

        <div className="mt-5 grid grid-cols-1 gap-6 md:grid-cols-3">
          <div>
            <div className="flex items-baseline justify-between text-sm">
              <span className="text-zinc-700 font-medium">Client Rule Engine</span>
              <span className="font-mono font-semibold text-zinc-950 tabular-nums">
                {scan.breakdown.clientRuleScore} / 100
              </span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-zinc-200">
              <div
                className="h-full rounded-full bg-zinc-700 transition-all duration-500"
                style={{ width: `${scan.breakdown.clientRuleScore}%` }}
              />
            </div>
            <p className="mt-1.5 text-xs text-zinc-500 tabular-nums">
              Weight: {rulePct}% · {scan.breakdown.ruleFindings.length} local trigger(s)
            </p>
          </div>

          <div>
            <div className="flex items-baseline justify-between text-sm">
              <span className="text-zinc-700 font-medium">AI Evidence Analysis</span>
              <span className="font-mono font-semibold text-zinc-950 tabular-nums">
                {scan.breakdown.aiScore} / 100
              </span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-zinc-200">
              <div
                className="h-full rounded-full bg-zinc-950 transition-all duration-500"
                style={{ width: `${scan.breakdown.aiScore}%` }}
              />
            </div>
            <p className="mt-1.5 text-xs text-zinc-500 tabular-nums">
              Weight: {aiPct}% · {scan.confidence} confidence
            </p>
          </div>

          <div>
            <div className="flex items-baseline justify-between text-sm">
              <span className="text-zinc-700 font-medium">Combined Risk Index</span>
              <span className="font-mono font-semibold text-zinc-950 tabular-nums">
                {scan.riskScore} / 100
              </span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-zinc-200">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  scan.riskLevel === 'Critical' || scan.riskLevel === 'High'
                    ? 'bg-red-600'
                    : scan.riskLevel === 'Medium'
                    ? 'bg-amber-500'
                    : 'bg-emerald-600'
                }`}
                style={{ width: `${scan.riskScore}%` }}
              />
            </div>
            <p className="mt-1.5 text-xs text-zinc-500">
              Classification: {scan.riskLevel} Risk
            </p>
          </div>
        </div>
      </section>

      {/* Main Content Split */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          {/* Evidence-Based Explanation */}
          <section className="glass-panel rounded-2xl p-6 sm:p-7">
            <h2 className="font-display text-lg font-semibold text-zinc-950">
              Evidence-Based Explanation
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-zinc-700">
              {scan.evidenceBasedExplanation}
            </p>

            {/* Extracted Highlights */}
            {scan.extractedHighlights && (
              <dl className="mt-5 grid grid-cols-1 gap-3 border-t border-zinc-200 pt-5 text-xs sm:grid-cols-2">
                {scan.extractedHighlights.companyName && (
                  <div>
                    <dt className="text-zinc-500">Company referenced</dt>
                    <dd className="mt-0.5 font-semibold text-zinc-950">{scan.extractedHighlights.companyName}</dd>
                  </div>
                )}
                {scan.extractedHighlights.roleTitle && (
                  <div>
                    <dt className="text-zinc-500">Role mentioned</dt>
                    <dd className="mt-0.5 font-semibold text-zinc-950">{scan.extractedHighlights.roleTitle}</dd>
                  </div>
                )}
                {scan.extractedHighlights.compensationMentioned && (
                  <div>
                    <dt className="text-zinc-500">Compensation / stipend</dt>
                    <dd className="mt-0.5 font-semibold text-zinc-950">{scan.extractedHighlights.compensationMentioned}</dd>
                  </div>
                )}
                {scan.extractedHighlights.contactChannel && (
                  <div>
                    <dt className="text-zinc-500">Contact channel</dt>
                    <dd className="mt-0.5 font-semibold text-zinc-950">{scan.extractedHighlights.contactChannel}</dd>
                  </div>
                )}
                {scan.extractedHighlights.feeMentioned && (
                  <div>
                    <dt className="text-zinc-500">Fee or deposit noted</dt>
                    <dd className="mt-0.5 font-semibold text-zinc-950">{scan.extractedHighlights.feeMentioned}</dd>
                  </div>
                )}
              </dl>
            )}
          </section>

          {/* Detected Warning Signs */}
          <section className="glass-panel rounded-2xl p-6 sm:p-7">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-semibold text-zinc-950">
                Detected Warning Signs
              </h2>
              <span className="font-mono text-xs text-zinc-500 tabular-nums">
                {scan.warningSigns.length} found
              </span>
            </div>

            {scan.warningSigns.length === 0 ? (
              <div className="mt-4 flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" aria-hidden="true" />
                <p>No prominent warning indicators were detected in the submitted material. Continue standard independent verification before signing or sharing documents.</p>
              </div>
            ) : (
              <ul className="mt-4 divide-y divide-zinc-200">
                {scan.warningSigns.map((sign, idx) => {
                  const meta = getSeverityMeta(sign.severity);
                  return (
                    <li key={`${sign.title}-${idx}`} className="py-4 first:pt-1 last:pb-0">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="flex items-center gap-2 text-sm font-semibold text-zinc-950">
                          <ShieldAlert className={`h-4 w-4 shrink-0 ${meta.color}`} aria-hidden="true" />
                          <span>{sign.title}</span>
                        </h3>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${meta.surface} ${meta.border} ${meta.color}`}
                        >
                          {meta.label} · {sign.source === 'both' ? 'Rule + AI' : sign.source === 'rule' ? 'Rule' : 'AI'}
                        </span>
                      </div>
                      <p className="mt-1.5 text-sm leading-relaxed text-zinc-700">
                        {sign.detail}
                      </p>
                      <p className="mt-2 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 font-mono text-xs text-zinc-700 break-words">
                        Evidence: {sign.evidence}
                      </p>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>

        {/* Right Column: Verification Matrix, Sources, Steps, Limitations */}
        <div className="space-y-6 lg:col-span-5">
          {/* Domain Verification (for URL Scans) */}
          {scan.domainVerification && (
            <section className="glass-panel rounded-2xl p-6">
              <h2 className="font-display text-base font-semibold text-zinc-950">
                Domain &amp; Company Alignment
              </h2>
              <dl className="mt-4 space-y-2.5 text-xs">
                <div className="flex justify-between gap-4 border-b border-zinc-200 pb-2">
                  <dt className="text-zinc-600">Official domain found</dt>
                  <dd className="font-mono font-medium text-zinc-950 text-right">
                    {scan.domainVerification.officialDomainFound || 'Not confirmed'}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 border-b border-zinc-200 pb-2">
                  <dt className="text-zinc-600">Recruiter email match</dt>
                  <dd className="font-semibold capitalize text-zinc-950">
                    {String(scan.domainVerification.emailDomainMatch || 'unknown').replace('_', ' ')}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 border-b border-zinc-200 pb-2">
                  <dt className="text-zinc-600">Career page presence</dt>
                  <dd className="font-semibold capitalize text-zinc-950">
                    {String(scan.domainVerification.careerPagePresence || 'unknown')}
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-zinc-600">Public scam reports</dt>
                  <dd className="font-semibold capitalize text-zinc-950">
                    {String(scan.domainVerification.scamReportsFound || 'unknown').replace('_', ' ')}
                  </dd>
                </div>
              </dl>
              {scan.domainVerification.notes && (
                <p className="mt-3 text-xs leading-relaxed text-zinc-600">
                  {scan.domainVerification.notes}
                </p>
              )}
            </section>
          )}

          {/* Grounded Public Web Sources */}
          {scan.groundedSources && scan.groundedSources.length > 0 && (
            <section className="glass-panel rounded-2xl p-6">
              <h2 className="font-display text-base font-semibold text-zinc-950">
                Web Search Citations
              </h2>
              <ul className="mt-3 space-y-2">
                {scan.groundedSources.map((source) => {
                  const safeHref = getSafeExternalHref(source.url);
                  if (!safeHref) return null;
                  return (
                    <li key={safeHref}>
                      <a
                        href={safeHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-start gap-1.5 text-xs font-medium text-zinc-950 underline underline-offset-2 hover:text-zinc-600 transition-colors break-all"
                      >
                        <ExternalLink className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>{source.title || safeHref}</span>
                      </a>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {/* Recommended Verification Steps */}
          <section className="glass-panel rounded-2xl p-6">
            <h2 className="font-display text-base font-semibold text-zinc-950">
              Recommended Verification Steps
            </h2>
            <p className="mt-1 text-xs text-zinc-600">
              Track each step as you independently confirm this opportunity.
            </p>
            <ul className="mt-4 space-y-3">
              {scan.recommendedSteps.map((step, idx) => {
                const isChecked = Boolean(checkedSteps[idx]);
                return (
                  <li key={idx}>
                    <label className="flex items-start gap-3 text-sm cursor-pointer">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => toggleStep(idx)}
                        className="mt-1 h-4 w-4 rounded border-zinc-300 bg-white text-zinc-950 accent-[#09090B] focus:ring-black shrink-0"
                      />
                      <span className={isChecked ? 'line-through text-zinc-400' : 'text-zinc-800'}>
                        {step}
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
          </section>

          {/* Reassuring / Positive Signals */}
          {scan.positiveSignals.length > 0 && (
            <section className="glass-panel rounded-2xl p-6">
              <h2 className="flex items-center gap-2 font-display text-base font-semibold text-zinc-950">
                <ShieldCheck className="h-4 w-4 text-emerald-700 shrink-0" aria-hidden="true" />
                <span>Reassuring Signals</span>
              </h2>
              <ul className="mt-3 space-y-2 text-xs leading-relaxed text-zinc-700">
                {scan.positiveSignals.map((sig, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-700" aria-hidden="true" />
                    <span>{sig}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Confidence & Limitations */}
          <section className="rounded-2xl border border-zinc-200 bg-white p-6">
            <h2 className="flex items-center gap-2 font-display text-base font-semibold text-zinc-950">
              <Info className="h-4 w-4 text-zinc-950 shrink-0" aria-hidden="true" />
              <span>Confidence &amp; Limitations</span>
            </h2>
            <p className="mt-2 text-xs text-zinc-600">
              Assessment confidence: <span className="font-semibold text-zinc-950">{scan.confidence}</span>
            </p>
            <ul className="mt-3 space-y-2 text-xs leading-relaxed text-zinc-600">
              {scan.limitations.map((lim, i) => (
                <li key={i} className="flex items-start gap-2">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-zinc-400" aria-hidden="true" />
                  <span>{lim}</span>
                </li>
              ))}
            </ul>
            <p className="mt-4 border-t border-zinc-200 pt-3 text-[11px] leading-relaxed text-zinc-500">
              JobShield AI reports risk indicators based on available evidence and does not declare any company or person definitively fraudulent.
            </p>
          </section>

          <button
            type="button"
            onClick={onNewScan}
            className="w-full rounded-lg bg-[#09090B] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#27272A] transition-colors cursor-pointer"
          >
            Run Another Scan
          </button>
        </div>
      </div>
    </div>
  );
}
