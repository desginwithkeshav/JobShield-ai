import React, { useEffect, useRef, useState } from 'react';
import {
  AlertOctagon,
  ArrowRight,
  Check,
  Chrome,
  Copy,
  Download,
  FileSearch,
  MousePointerClick,
  ScanText,
  X,
} from 'lucide-react';

interface ExtensionCompanionModalProps {
  open: boolean;
  onClose: () => void;
  onTestHandoff: () => void;
}

const EXTENSION_DOWNLOAD_URL =
  'https://github.com/desginwithkeshav/JobShield-ai/releases/download/v1.0/jobshield-extension.zip';
const CHROME_EXTENSIONS_URL = 'chrome://extensions';
const PRODUCTION_WEB_APP_URL = 'https://getjobshield.vercel.app';

const FEATURES = [
  {
    Icon: ScanText,
    title: 'One-Click Text Scan',
    description:
      'Highlight any WhatsApp, Telegram, Gmail, or LinkedIn recruiting message and send it straight to the Smart Scanner.',
  },
  {
    Icon: FileSearch,
    title: 'Offer Letter & QR Vision Scan',
    description:
      'Capture suspicious PDFs, image offer letters, or embedded payment QR codes for multimodal inspection.',
  },
  {
    Icon: MousePointerClick,
    title: 'Right-Click Context Scan',
    description:
      'Right-click any suspicious link or job paragraph on the web to open it pre-filled inside JobShield AI.',
  },
  {
    Icon: AlertOctagon,
    title: 'Auto-Alert Red Badge',
    description:
      'Highlights risk signals automatically on WhatsApp Web, Gmail, LinkedIn, and Internshala using matching Hinglish rules.',
  },
];

export function ExtensionCompanionModal({
  open,
  onClose,
  onTestHandoff,
}: ExtensionCompanionModalProps) {
  const [copiedUrl, setCopiedUrl] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) {
      setCopiedUrl(false);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
        copyTimerRef.current = null;
      }
    }
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
        copyTimerRef.current = null;
      }
    };
  }, [open]);

  const handleCopyExtensionsUrl = async () => {
    try {
      await navigator.clipboard.writeText(CHROME_EXTENSIONS_URL);
      setCopiedUrl(true);
    } catch {
      const tempInput = document.createElement('textarea');
      tempInput.value = CHROME_EXTENSIONS_URL;
      tempInput.setAttribute('readonly', '');
      tempInput.style.position = 'fixed';
      tempInput.style.opacity = '0';
      document.body.appendChild(tempInput);
      tempInput.select();
      try {
        document.execCommand('copy');
        setCopiedUrl(true);
      } finally {
        document.body.removeChild(tempInput);
      }
    }
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      setCopiedUrl(false);
      copyTimerRef.current = null;
    }, 2000);
  };

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="extension-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/40 p-4 backdrop-blur-sm"
    >
      <div
        className="fixed inset-0"
        aria-hidden="true"
        onClick={onClose}
      />
      <div className="relative z-10 w-full max-w-2xl rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6 shadow-xl max-h-[92vh] overflow-y-auto">
        <button
          type="button"
          aria-label="Close browser extension dialog"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-950 transition-colors cursor-pointer"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>

        <div className="flex items-center gap-3 pr-8">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#09090B] text-white">
            <Chrome className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 id="extension-modal-title" className="font-display text-xl font-bold text-zinc-950">
              JobShield Chrome Extension
            </h2>
            <p className="text-xs text-zinc-600">
              Instant Hinglish &amp; English scam screening directly inside your browser tabs.
            </p>
          </div>
        </div>

        {/* Download CTA + 4-Step Installation Guide */}
        <div className="mt-4 rounded-xl border border-zinc-200 bg-[#FAFAFA] p-4 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-sm font-semibold text-zinc-950">
                Download &amp; install in Chrome
              </h3>
              <p className="mt-0.5 text-xs text-zinc-600">
                Release v1.0 · <span className="font-mono text-zinc-950">jobshield-extension.zip</span>
              </p>
            </div>
            <a
              href={EXTENSION_DOWNLOAD_URL}
              download="jobshield-extension.zip"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#09090B] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#27272A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Download Extension (.zip)</span>
            </a>
          </div>

          <div className="mt-4 border-t border-zinc-200 pt-3.5">
            <h4 className="text-xs font-semibold text-zinc-950">
              Installation guide
            </h4>
            <ol className="mt-2.5 space-y-2">
              <li className="grid grid-cols-[auto_1fr] items-baseline gap-2.5 text-xs leading-relaxed text-zinc-600">
                <span className="font-mono text-[11px] font-semibold text-zinc-950 tabular-nums whitespace-nowrap">
                  Step 1
                </span>
                <p>
                  Download and extract (unzip){' '}
                  <code className="rounded border border-zinc-200 bg-white px-1.5 py-0.5 font-mono text-[11px] text-zinc-950">
                    jobshield-extension.zip
                  </code>
                  .
                </p>
              </li>

              <li className="grid grid-cols-[auto_1fr] items-baseline gap-2.5 text-xs leading-relaxed text-zinc-600">
                <span className="font-mono text-[11px] font-semibold text-zinc-950 tabular-nums whitespace-nowrap">
                  Step 2
                </span>
                <div>
                  Open{' '}
                  <span className="inline-flex max-w-full flex-nowrap items-center gap-1.5 align-middle">
                    <code className="rounded border border-zinc-200 bg-white px-1.5 py-0.5 font-mono text-[11px] text-zinc-950 whitespace-nowrap">
                      {CHROME_EXTENSIONS_URL}
                    </code>
                    <button
                      type="button"
                      onClick={handleCopyExtensionsUrl}
                      aria-label="Copy chrome://extensions URL"
                      className="inline-flex shrink-0 items-center gap-1 rounded-md border border-zinc-300 bg-white px-2 py-0.5 text-[11px] font-semibold text-zinc-950 transition-colors hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black cursor-pointer"
                    >
                      {copiedUrl ? (
                        <>
                          <Check className="h-3 w-3 shrink-0" aria-hidden="true" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3 shrink-0" aria-hidden="true" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </span>{' '}
                  in Google Chrome and turn ON &ldquo;Developer mode&rdquo; (top-right).
                </div>
              </li>

              <li className="grid grid-cols-[auto_1fr] items-baseline gap-2.5 text-xs leading-relaxed text-zinc-600">
                <span className="font-mono text-[11px] font-semibold text-zinc-950 tabular-nums whitespace-nowrap">
                  Step 3
                </span>
                <p>
                  Click &ldquo;Load unpacked&rdquo; and select the extracted folder.
                </p>
              </li>

              <li className="grid grid-cols-[auto_1fr] items-baseline gap-2.5 text-xs leading-relaxed text-zinc-600">
                <span className="font-mono text-[11px] font-semibold text-zinc-950 tabular-nums whitespace-nowrap">
                  Step 4
                </span>
                <p>
                  Pin JobShield AI from the Extensions icon and scan any job post, WhatsApp/Telegram message, or email. (If needed in Extension Settings, set Web App URL to{' '}
                  <a
                    href={PRODUCTION_WEB_APP_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-mono text-[11px] font-medium text-zinc-950 underline decoration-zinc-300 underline-offset-2 hover:decoration-zinc-950 whitespace-nowrap"
                  >
                    {PRODUCTION_WEB_APP_URL}
                  </a>
                  )
                </p>
              </li>
            </ol>
          </div>
        </div>

        {/* Features Grid */}
        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {FEATURES.map(({ Icon, title, description }) => (
            <div
              key={title}
              className="rounded-xl border border-zinc-200 bg-white p-3.5"
            >
              <div className="flex items-center gap-2 text-zinc-950">
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <h3 className="text-sm font-semibold text-zinc-950">{title}</h3>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-zinc-600">
                {description}
              </p>
            </div>
          ))}
        </div>

        {/* Footer CTA */}
        <div className="mt-4 flex flex-col-reverse gap-3 border-t border-zinc-200 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-zinc-600">
            Try how extension handoff auto-fills the scanner using a simulated WhatsApp capture.
          </p>
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-zinc-300 bg-white px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-zinc-50 transition-colors cursor-pointer"
            >
              Close
            </button>
            <button
              type="button"
              onClick={onTestHandoff}
              className="inline-flex items-center gap-2 rounded-lg border border-zinc-950 bg-white px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-zinc-100 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2 whitespace-nowrap cursor-pointer"
            >
              <span>Test Extension Handoff</span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

