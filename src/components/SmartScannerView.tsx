import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Chrome,
  ExternalLink,
  FileSearch,
  Globe,
  Loader2,
  MessageSquareText,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { ExtensionHandoffPayload } from '../utils/extensionHandoff';
import type { ScanRecord, ScanType } from '../types/scan';
import {
  generateSampleOfferLetterImage,
  MESSAGE_PRESETS,
  URL_PRESETS,
} from '../data/presets';
import { analyzeDocumentAPI, analyzeMessageAPI, analyzeUrlAPI } from '../services/api';
import { buildScanRecord, runClientRuleChecks } from '../utils/scamRules';
import { sanitizeReportField } from '../utils/textSanitizer';
import {
  formatFileSize,
  validateEmailOptional,
  validateJobUrl,
  validateOfferDocument,
} from '../utils/validators';
import { getSeverityMeta } from './RiskVisuals';

interface SmartScannerViewProps {
  initialTab: ScanType;
  extensionImport?: ExtensionHandoffPayload | null;
  onScanComplete: (record: ScanRecord) => void;
}

interface SelectedDocument {
  fileName: string;
  mimeType: string;
  base64Data: string;
  sizeBytes: number;
  previewUrl?: string;
}

const SCANNER_TABS: Array<{ id: ScanType; label: string; Icon: typeof MessageSquareText }> = [
  { id: 'message', label: 'Message & JD', Icon: MessageSquareText },
  { id: 'document', label: 'Offer Letter PDF / Image', Icon: FileSearch },
  { id: 'url', label: 'Job URL & Company', Icon: Globe },
];

export function SmartScannerView({
  initialTab,
  extensionImport,
  onScanComplete,
}: SmartScannerViewProps) {
  const [activeTab, setActiveTab] = useState<ScanType>(extensionImport?.targetTab ?? initialTab);
  const [extensionBannerDismissed, setExtensionBannerDismissed] = useState(false);

  // Tab A: Message & JD state
  const [msgText, setMsgText] = useState(extensionImport?.scanText ?? '');
  const [msgCompany, setMsgCompany] = useState('');
  const [msgEmail, setMsgEmail] = useState('');

  // Tab B: Document state
  const [doc, setDoc] = useState<SelectedDocument | null>(null);
  const [docNotes, setDocNotes] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Tab C: URL state
  const [jobUrl, setJobUrl] = useState(
    !extensionImport?.scanText && extensionImport?.sourceUrl ? extensionImport.sourceUrl : ''
  );
  const [urlCompany, setUrlCompany] = useState('');
  const [urlEmail, setUrlEmail] = useState('');

  // Shared UI states
  const [validationError, setValidationError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [loadingLabel, setLoadingLabel] = useState('');

  // Live instant client-side rule pre-checks (Message & URL tabs)
  const liveMessagePrecheck = useMemo(() => {
    if (msgText.trim().length < 10 && !msgCompany.trim() && !msgEmail.trim()) {
      return null;
    }
    return runClientRuleChecks({
      text: msgText,
      companyName: msgCompany,
      recruiterEmail: msgEmail,
    });
  }, [msgText, msgCompany, msgEmail]);

  const liveUrlPrecheck = useMemo(() => {
    if (!jobUrl.trim()) return null;
    const valid = validateJobUrl(jobUrl);
    if (!valid.valid) return null;
    return runClientRuleChecks({
      url: valid.normalized,
      companyName: urlCompany,
      recruiterEmail: urlEmail,
    });
  }, [jobUrl, urlCompany, urlEmail]);

  const switchTab = (tab: ScanType) => {
    setActiveTab(tab);
    setValidationError(null);
    setApiError(null);
  };

  const handleLoadMessagePreset = (presetId: string) => {
    const preset = MESSAGE_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setMsgText(preset.text);
    setMsgCompany(preset.companyName);
    setMsgEmail(preset.recruiterEmail);
    setValidationError(null);
    setApiError(null);
  };

  const handleLoadUrlPreset = (presetId: string) => {
    const preset = URL_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setJobUrl(preset.url);
    setUrlCompany(preset.companyName);
    setUrlEmail(preset.recruiterEmail);
    setValidationError(null);
    setApiError(null);
  };

  const handleLoadSampleDoc = async (variant: 'suspicious' | 'clean') => {
    try {
      setValidationError(null);
      setApiError(null);
      const sample = await generateSampleOfferLetterImage(variant);
      setDoc({
        fileName: sample.fileName,
        mimeType: sample.mimeType,
        base64Data: sample.base64Data,
        sizeBytes: sample.sizeBytes,
        previewUrl: sample.dataUrl,
      });
      setDocNotes(
        variant === 'suspicious'
          ? 'Sample fictional offer letter loaded to test multimodal payment-fee and letterhead detection.'
          : 'Sample fictional clean offer letter loaded for comparison.'
      );
    } catch {
      setValidationError('Could not generate the sample offer letter preview in this browser.');
    }
  };

  const processSelectedFile = (file: File) => {
    setValidationError(null);
    setApiError(null);

    const check = validateOfferDocument({
      name: file.name,
      type: file.type,
      size: file.size,
    });
    if (!check.valid) {
      setValidationError(check.error || 'Invalid file.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const commaIndex = result.indexOf(',');
      const base64Data = commaIndex !== -1 ? result.slice(commaIndex + 1) : '';
      if (!base64Data) {
        setValidationError('Unable to read the selected file contents.');
        return;
      }
      setDoc({
        fileName: file.name,
        mimeType: file.type,
        base64Data,
        sizeBytes: file.size,
        previewUrl: file.type.startsWith('image/') ? result : undefined,
      });
    };
    reader.onerror = () => {
      setValidationError('Failed to read the uploaded file. Please try selecting it again.');
    };
    reader.readAsDataURL(file);
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processSelectedFile(file);
    }
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      processSelectedFile(file);
    }
  };

  const handleAnalyzeMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);
    setApiError(null);

    const trimmed = msgText.trim();
    if (trimmed.length < 15) {
      setValidationError('Paste at least 15 characters of the message, email, or job description.');
      return;
    }
    const emailCheck = validateEmailOptional(msgEmail);
    if (!emailCheck.valid) {
      setValidationError(emailCheck.error || 'Invalid recruiter email.');
      return;
    }

    const ruleResult = runClientRuleChecks({
      text: trimmed,
      companyName: msgCompany.trim() || undefined,
      recruiterEmail: msgEmail.trim() || undefined,
    });

    setIsAnalyzing(true);
    setLoadingLabel('Running hybrid rule checks and AI evidence analysis…');
    try {
      const aiResult = await analyzeMessageAPI({
        text: trimmed,
        companyName: msgCompany.trim() || undefined,
        recruiterEmail: msgEmail.trim() || undefined,
      });

      const title =
        sanitizeReportField(aiResult.extractedHighlights?.roleTitle) ||
        sanitizeReportField(msgCompany) ||
        'Recruitment Message Assessment';
      const subjectLabel =
        msgEmail.trim() ||
        sanitizeReportField(aiResult.extractedHighlights?.companyName) ||
        sanitizeReportField(msgCompany) ||
        `${trimmed.slice(0, 42)}…`;

      const record = buildScanRecord({
        id: `scan-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        type: 'message',
        title,
        subjectLabel,
        ruleResult,
        aiResult,
        inputSnapshot: {
          label: 'Recruitment Message / JD',
          contentPreview: trimmed.slice(0, 220),
          rawText: trimmed,
          companyName: msgCompany.trim() || undefined,
          recruiterEmail: msgEmail.trim() || undefined,
        },
      });
      onScanComplete(record);
    } catch (err) {
      setApiError(err instanceof Error ? err.message : 'Unable to complete message analysis.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleAnalyzeDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);
    setApiError(null);

    if (!doc) {
      setValidationError('Upload a PDF or image offer letter, or load one of the sample demos below.');
      return;
    }

    const ruleResult = runClientRuleChecks({
      text: docNotes.trim(),
    });

    setIsAnalyzing(true);
    setLoadingLabel('Inspecting offer letter layout, wording, and payment indicators…');
    try {
      const aiResult = await analyzeDocumentAPI({
        fileName: doc.fileName,
        mimeType: doc.mimeType,
        base64Data: doc.base64Data,
        notes: docNotes.trim() || undefined,
      });

      const cleanDocCompany = sanitizeReportField(aiResult.extractedHighlights?.companyName);
      const cleanDocRole = sanitizeReportField(aiResult.extractedHighlights?.roleTitle);
      const title =
        cleanDocCompany && cleanDocRole
          ? `${cleanDocCompany} — ${cleanDocRole}`
          : cleanDocRole || doc.fileName;

      const record = buildScanRecord({
        id: `scan-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        type: 'document',
        title,
        subjectLabel: doc.fileName,
        ruleResult,
        aiResult,
        inputSnapshot: {
          label: 'Offer Letter Document',
          contentPreview: `${doc.fileName} · ${formatFileSize(doc.sizeBytes)}`,
          fileName: doc.fileName,
          fileMimeType: doc.mimeType,
          fileSizeBytes: doc.sizeBytes,
        },
      });
      onScanComplete(record);
    } catch (err) {
      setApiError(err instanceof Error ? err.message : 'Unable to complete document analysis.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleAnalyzeUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);
    setApiError(null);

    const urlCheck = validateJobUrl(jobUrl);
    if (!urlCheck.valid || !urlCheck.normalized || !urlCheck.hostname) {
      setValidationError(urlCheck.error || 'Enter a valid https:// URL.');
      return;
    }
    const emailCheck = validateEmailOptional(urlEmail);
    if (!emailCheck.valid) {
      setValidationError(emailCheck.error || 'Enter a valid recruiter email.');
      return;
    }

    const ruleResult = runClientRuleChecks({
      url: urlCheck.normalized,
      companyName: urlCompany.trim() || undefined,
      recruiterEmail: urlEmail.trim() || undefined,
    });

    setIsAnalyzing(true);
    setLoadingLabel('Checking domain alignment and public web search references…');
    try {
      const aiResult = await analyzeUrlAPI({
        url: urlCheck.normalized,
        companyName: urlCompany.trim() || undefined,
        recruiterEmail: urlEmail.trim() || undefined,
      });

      const title = urlCompany.trim()
        ? `${urlCompany.trim()} — Domain Verification`
        : `${urlCheck.hostname} Verification`;

      const record = buildScanRecord({
        id: `scan-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        type: 'url',
        title,
        subjectLabel: urlCheck.hostname,
        ruleResult,
        aiResult,
        inputSnapshot: {
          label: 'Job URL Verification',
          contentPreview: urlCheck.normalized,
          url: urlCheck.normalized,
          companyName: urlCompany.trim() || undefined,
          recruiterEmail: urlEmail.trim() || undefined,
        },
      });
      onScanComplete(record);
    } catch (err) {
      setApiError(err instanceof Error ? err.message : 'Unable to verify URL right now.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const activePrecheck =
    activeTab === 'message'
      ? liveMessagePrecheck
      : activeTab === 'url'
      ? liveUrlPrecheck
      : null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-zinc-950 sm:text-3xl">
          Unified Smart Scanner
        </h1>
        <p className="mt-1.5 text-sm text-zinc-600">
          Choose an input type below. Never submit passwords, OTPs, or payment card numbers.
        </p>
      </div>

      {/* Chrome Extension Auto-Fill Banner */}
      {extensionImport && !extensionBannerDismissed && (
        <div
          role="status"
          className="flex items-start justify-between gap-4 rounded-xl border border-zinc-300 bg-white px-4 py-3.5 text-sm shadow-sm"
        >
          <div className="flex min-w-0 items-start gap-3">
            <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#09090B] text-white">
              <Chrome className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="font-semibold text-zinc-950">
                Imported from JobShield Chrome Extension
              </p>
              {extensionImport.sourceTitle && (
                <p className="mt-0.5 truncate text-xs text-zinc-700">
                  {extensionImport.sourceTitle}
                </p>
              )}
              {extensionImport.sourceUrl && (
                extensionImport.safeSourceHref ? (
                  <a
                    href={extensionImport.safeSourceHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-1 inline-flex max-w-full items-center gap-1 font-mono text-xs text-zinc-950 underline underline-offset-2 hover:text-zinc-700 truncate"
                  >
                    <span className="truncate">{extensionImport.sourceUrl}</span>
                    <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                  </a>
                ) : (
                  <p className="mt-1 truncate font-mono text-xs text-zinc-600">
                    {extensionImport.sourceUrl}
                  </p>
                )
              )}
            </div>
          </div>
          <button
            type="button"
            aria-label="Dismiss extension import banner"
            onClick={() => setExtensionBannerDismissed(true)}
            className="shrink-0 rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-950 transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Segmented Tab Bar */}
      <div
        role="tablist"
        aria-label="Scanner input modes"
        className="grid grid-cols-1 gap-1.5 rounded-xl border border-zinc-200 bg-white p-1.5 shadow-sm sm:flex sm:flex-wrap"
      >
        {SCANNER_TABS.map(({ id, label, Icon }) => {
          const isSelected = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              id={`tab-${id}`}
              aria-controls={`panel-${id}`}
              onClick={() => switchTab(id)}
              className={`flex w-full items-center justify-center gap-2 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors whitespace-nowrap cursor-pointer sm:w-auto sm:flex-1 sm:min-w-[160px] sm:px-4 ${
                isSelected
                  ? 'bg-[#09090B] text-white'
                  : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Main Input Panel */}
        <div className="lg:col-span-8">
          <div className="glass-panel rounded-2xl p-6 sm:p-7">
            {/* Validation / API Error Banner */}
            {validationError && (
              <div
                role="alert"
                className="mb-5 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
                <span>{validationError}</span>
              </div>
            )}

            {apiError && (
              <div
                role="alert"
                className="mb-5 flex flex-col gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900 sm:flex-row sm:items-start sm:justify-between"
              >
                <div className="flex items-start gap-3">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
                  <div>
                    <p className="font-semibold text-red-950">AI analysis could not finish</p>
                    <p className="mt-1 text-xs leading-relaxed text-red-800">{apiError}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setApiError(null)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 whitespace-nowrap shrink-0 cursor-pointer self-start"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Dismiss</span>
                </button>
              </div>
            )}

            {/* Loading Overlay */}
            {isAnalyzing ? (
              <div
                className="relative flex min-h-[340px] flex-col items-center justify-center overflow-hidden rounded-xl border border-zinc-200 bg-zinc-50 px-6 py-12 text-center"
                aria-live="polite"
              >
                <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-zinc-950/8 to-transparent animate-scan-sweep" />
                <Loader2 className="h-9 w-9 animate-spin text-zinc-950" aria-hidden="true" />
                <h2 className="mt-5 font-display text-lg font-semibold text-zinc-950">
                  Analyzing risk indicators
                </h2>
                <p className="mt-2 max-w-md text-sm text-zinc-600">{loadingLabel}</p>
                <p className="mt-4 text-xs text-zinc-500">
                  Client rule checks complete · Waiting for server-side verification
                </p>
              </div>
            ) : (
              <>
                {/* Tab A: Recruitment Message & JD */}
                {activeTab === 'message' && (
                  <form
                    id="panel-message"
                    role="tabpanel"
                    aria-labelledby="tab-message"
                    onSubmit={handleAnalyzeMessage}
                    className="space-y-5"
                  >
                    <div>
                      <p className="text-xs font-medium text-zinc-500">One-click demo presets</p>
                      <div className="mt-2.5 flex flex-wrap gap-2">
                        {MESSAGE_PRESETS.map((preset) => (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => handleLoadMessagePreset(preset.id)}
                            className="rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-950 transition-colors hover:bg-zinc-50 hover:border-zinc-400 cursor-pointer"
                          >
                            {preset.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label htmlFor="msg-company" className="block text-xs font-semibold text-zinc-950">
                          Claimed company (optional)
                        </label>
                        <input
                          id="msg-company"
                          type="text"
                          value={msgCompany}
                          onChange={(e) => setMsgCompany(e.target.value)}
                          placeholder="e.g., Infosys or Acme Labs"
                          className="mt-1.5 w-full rounded-lg border border-zinc-300 bg-white px-3.5 py-2.5 text-sm text-zinc-950 placeholder-zinc-500 focus:border-zinc-950 focus:outline-none focus:ring-2 focus:ring-black"
                        />
                      </div>
                      <div>
                        <label htmlFor="msg-email" className="block text-xs font-semibold text-zinc-950">
                          Recruiter email (optional)
                        </label>
                        <input
                          id="msg-email"
                          type="text"
                          value={msgEmail}
                          onChange={(e) => setMsgEmail(e.target.value)}
                          placeholder="e.g., hr@company.com"
                          className="mt-1.5 w-full rounded-lg border border-zinc-300 bg-white px-3.5 py-2.5 text-sm text-zinc-950 placeholder-zinc-500 focus:border-zinc-950 focus:outline-none focus:ring-2 focus:ring-black"
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="msg-body" className="block text-xs font-semibold text-zinc-950">
                        Recruitment message, email, DM, or job description
                      </label>
                      <textarea
                        id="msg-body"
                        rows={9}
                        value={msgText}
                        onChange={(e) => setMsgText(e.target.value)}
                        placeholder="Paste the full email, WhatsApp/Telegram message, LinkedIn DM, or job description here…"
                        className="mt-1.5 w-full resize-y rounded-xl border border-zinc-300 bg-white p-4 text-sm leading-relaxed text-zinc-950 placeholder-zinc-500 focus:border-zinc-950 focus:outline-none focus:ring-2 focus:ring-black"
                      />
                      <div className="mt-1.5 flex items-center justify-between text-xs text-zinc-500">
                        <span>Redact any private IDs or phone numbers before submitting.</span>
                        <span className="font-mono tabular-nums">{msgText.length.toLocaleString()} / 30,000</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setMsgText('');
                          setMsgCompany('');
                          setMsgEmail('');
                          setValidationError(null);
                          setApiError(null);
                        }}
                        className="text-xs font-medium text-zinc-600 hover:text-zinc-950 transition-colors cursor-pointer"
                      >
                        Clear fields
                      </button>
                      <button
                        type="submit"
                        className="inline-flex items-center gap-2 rounded-lg bg-[#09090B] px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#27272A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2 cursor-pointer"
                      >
                        <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>Analyze Message</span>
                      </button>
                    </div>
                  </form>
                )}

                {/* Tab B: Offer Letter PDF / Image */}
                {activeTab === 'document' && (
                  <form
                    id="panel-document"
                    role="tabpanel"
                    aria-labelledby="tab-document"
                    onSubmit={handleAnalyzeDocument}
                    className="space-y-5"
                  >
                    <div>
                      <p className="text-xs font-medium text-zinc-500">One-click fictional sample offer letters</p>
                      <div className="mt-2.5 flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => handleLoadSampleDoc('suspicious')}
                          className="rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-950 transition-colors hover:bg-zinc-50 hover:border-zinc-400 cursor-pointer"
                        >
                          Load Suspicious Sample Letter
                        </button>
                        <button
                          type="button"
                          onClick={() => handleLoadSampleDoc('clean')}
                          className="rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-950 transition-colors hover:bg-zinc-50 hover:border-zinc-400 cursor-pointer"
                        >
                          Load Standard Sample Letter
                        </button>
                      </div>
                    </div>

                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="application/pdf,image/png,image/jpeg,image/webp"
                      onChange={handleFileInputChange}
                      className="sr-only"
                      aria-label="Upload offer letter PDF or image"
                    />

                    <div
                      onDragOver={(e) => {
                        e.preventDefault();
                        setIsDragging(true);
                      }}
                      onDragLeave={() => setIsDragging(false)}
                      onDrop={handleDrop}
                      className={`rounded-xl border border-dashed p-8 text-center transition-colors ${
                        isDragging
                          ? 'border-zinc-950 bg-zinc-100'
                          : 'border-zinc-300 bg-[#FAFAFA]'
                      }`}
                    >
                      {!doc ? (
                        <div className="flex flex-col items-center">
                          <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-zinc-200 bg-white text-zinc-950 shadow-sm">
                            <Upload className="h-6 w-6" aria-hidden="true" />
                          </div>
                          <p className="mt-4 text-sm font-semibold text-zinc-950">
                            Drop your offer letter here, or browse files
                          </p>
                          <p className="mt-1 text-xs text-zinc-600">
                            Supports PDF, PNG, JPEG, WebP · Maximum size 10 MB
                          </p>
                          <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            className="mt-5 rounded-lg border border-zinc-300 bg-white px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-zinc-50 hover:border-zinc-400 transition-colors cursor-pointer"
                          >
                            Select File
                          </button>
                        </div>
                      ) : (
                        <div className="flex flex-col items-center gap-4 sm:flex-row sm:text-left">
                          {doc.previewUrl ? (
                            <img
                              src={doc.previewUrl}
                              alt={`Preview of ${doc.fileName}`}
                              className="h-32 w-24 shrink-0 rounded-lg border border-zinc-200 object-cover bg-white shadow-sm"
                            />
                          ) : (
                            <div className="flex h-24 w-20 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-950">
                              <FileSearch className="h-8 w-8" aria-hidden="true" />
                            </div>
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-semibold text-zinc-950">{doc.fileName}</p>
                            <p className="mt-1 font-mono text-xs text-zinc-600 tabular-nums">
                              {doc.mimeType} · {formatFileSize(doc.sizeBytes)}
                            </p>
                            <div className="mt-3 flex flex-wrap items-center justify-center gap-3 sm:justify-start">
                              <button
                                type="button"
                                onClick={() => fileInputRef.current?.click()}
                                className="text-xs font-semibold text-zinc-950 hover:underline cursor-pointer"
                              >
                                Replace file
                              </button>
                              <button
                                type="button"
                                onClick={() => setDoc(null)}
                                className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 hover:underline cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Remove</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    <div>
                      <label htmlFor="doc-notes" className="block text-xs font-semibold text-zinc-950">
                        Additional context (optional)
                      </label>
                      <textarea
                        id="doc-notes"
                        rows={3}
                        value={docNotes}
                        onChange={(e) => setDocNotes(e.target.value)}
                        placeholder="e.g., Received via WhatsApp without an interview, or sender asked for a fee by email…"
                        className="mt-1.5 w-full rounded-xl border border-zinc-300 bg-white p-3.5 text-sm text-zinc-950 placeholder-zinc-500 focus:border-zinc-950 focus:outline-none focus:ring-2 focus:ring-black"
                      />
                    </div>

                    <div className="flex justify-end pt-1">
                      <button
                        type="submit"
                        className="inline-flex items-center gap-2 rounded-lg bg-[#09090B] px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#27272A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2 cursor-pointer"
                      >
                        <FileSearch className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>Scan Offer Letter</span>
                      </button>
                    </div>
                  </form>
                )}

                {/* Tab C: Job URL & Company Verification */}
                {activeTab === 'url' && (
                  <form
                    id="panel-url"
                    role="tabpanel"
                    aria-labelledby="tab-url"
                    onSubmit={handleAnalyzeUrl}
                    className="space-y-5"
                  >
                    <div>
                      <p className="text-xs font-medium text-zinc-500">One-click demo presets</p>
                      <div className="mt-2.5 flex flex-wrap gap-2">
                        {URL_PRESETS.map((preset) => (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => handleLoadUrlPreset(preset.id)}
                            className="rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-950 transition-colors hover:bg-zinc-50 hover:border-zinc-400 cursor-pointer"
                          >
                            {preset.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label htmlFor="job-url-input" className="block text-xs font-semibold text-zinc-950">
                        Job posting or company portal URL
                      </label>
                      <input
                        id="job-url-input"
                        type="text"
                        value={jobUrl}
                        onChange={(e) => setJobUrl(e.target.value)}
                        placeholder="https://careers.example.com/internship"
                        className="mt-1.5 w-full rounded-lg border border-zinc-300 bg-white px-3.5 py-2.5 font-mono text-sm text-zinc-950 placeholder-zinc-500 focus:border-zinc-950 focus:outline-none focus:ring-2 focus:ring-black"
                      />
                      <p className="mt-1.5 text-xs text-zinc-500">
                        Strict URL check blocks scripts and private addresses. We verify public presence via search—never by executing page code.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label htmlFor="url-company" className="block text-xs font-semibold text-zinc-950">
                          Claimed company name (optional)
                        </label>
                        <input
                          id="url-company"
                          type="text"
                          value={urlCompany}
                          onChange={(e) => setUrlCompany(e.target.value)}
                          placeholder="e.g., TCS or Stripe"
                          className="mt-1.5 w-full rounded-lg border border-zinc-300 bg-white px-3.5 py-2.5 text-sm text-zinc-950 placeholder-zinc-500 focus:border-zinc-950 focus:outline-none focus:ring-2 focus:ring-black"
                        />
                      </div>
                      <div>
                        <label htmlFor="url-email" className="block text-xs font-semibold text-zinc-950">
                          Recruiter email address (optional)
                        </label>
                        <input
                          id="url-email"
                          type="text"
                          value={urlEmail}
                          onChange={(e) => setUrlEmail(e.target.value)}
                          placeholder="e.g., hiring@company.com"
                          className="mt-1.5 w-full rounded-lg border border-zinc-300 bg-white px-3.5 py-2.5 text-sm text-zinc-950 placeholder-zinc-500 focus:border-zinc-950 focus:outline-none focus:ring-2 focus:ring-black"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setJobUrl('');
                          setUrlCompany('');
                          setUrlEmail('');
                          setValidationError(null);
                          setApiError(null);
                        }}
                        className="text-xs font-medium text-zinc-600 hover:text-zinc-950 transition-colors cursor-pointer"
                      >
                        Clear fields
                      </button>
                      <button
                        type="submit"
                        className="inline-flex items-center gap-2 rounded-lg bg-[#09090B] px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#27272A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2 cursor-pointer"
                      >
                        <Globe className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>Verify URL &amp; Company</span>
                      </button>
                    </div>
                  </form>
                )}
              </>
            )}
          </div>
        </div>

        {/* Right Side: Live Client-Side Rule Pre-Check & Safety Guidance */}
        <div className="space-y-5 lg:col-span-4">
          <div className="glass-panel rounded-2xl p-6">
            <h2 className="font-display text-base font-semibold text-zinc-950">
              Live Rule Pre-Check
            </h2>
            <p className="mt-1 text-xs text-zinc-600">
              Fast browser-side pattern detection runs instantly before AI verification.
            </p>

            {activeTab === 'document' ? (
              <p className="mt-4 text-xs leading-relaxed text-zinc-600">
                Visual text, letterheads, logos, and embedded payment details inside PDFs and images are inspected server-side when you click <span className="font-semibold text-zinc-950">Scan Offer Letter</span>.
              </p>
            ) : !activePrecheck ? (
              <p className="mt-4 text-xs leading-relaxed text-zinc-500">
                Start typing or load a demo preset to preview instant rule flags here.
              </p>
            ) : activePrecheck.findings.length === 0 ? (
              <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-700">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>No local rule triggers matched yet. Full contextual analysis will still inspect subtle risk factors.</span>
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                <div className="flex items-baseline justify-between border-b border-zinc-200 pb-2.5">
                  <span className="text-xs font-medium text-zinc-600">Preliminary rule score</span>
                  <span
                    className={`font-mono text-sm font-semibold tabular-nums ${
                      activePrecheck.score >= 50 ? 'text-red-700' : 'text-amber-700'
                    }`}
                  >
                    {activePrecheck.score} / 100
                  </span>
                </div>
                <ul className="space-y-2.5">
                  {activePrecheck.findings.map((finding) => {
                    const meta = getSeverityMeta(finding.severity);
                    return (
                      <li key={finding.id} className="text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-zinc-950">{finding.title}</span>
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold shrink-0 ${meta.surface} ${meta.border} ${meta.color}`}
                          >
                            {meta.label}
                          </span>
                        </div>
                        <p className="mt-0.5 text-zinc-600 line-clamp-2">{finding.evidence}</p>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-zinc-200 bg-white p-5">
            <h3 className="text-xs font-semibold text-zinc-950">What we check</h3>
            <ul className="mt-3 space-y-2 text-xs leading-relaxed text-zinc-600">
              <li>Upfront registration, joining, form, or UPI fee demands</li>
              <li>Hinglish task scams and contact-harvesting lures</li>
              <li>Personal email domains claiming major brands</li>
              <li>Urgent payment pressure and skipped interviews</li>
              <li>Telegram or WhatsApp-only hiring flows</li>
              <li>Domain mismatches and public scam mentions</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
