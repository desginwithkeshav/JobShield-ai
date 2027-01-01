import React, { useEffect } from 'react';
import {
  AlertOctagon,
  ArrowRight,
  Chrome,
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

const SETUP_STEPS = [
  {
    step: '01',
    title: 'Install JobShield Companion',
    detail: 'Load the unpacked JobShield Chrome Extension folder or install from Chrome Web Store when published.',
  },
  {
    step: '02',
    title: 'Pin it to your toolbar',
    detail: 'Click the puzzle icon in Chrome and pin JobShield AI so the live risk badge stays visible on job sites.',
  },
  {
    step: '03',
    title: 'Send leads to this workspace',
    detail: 'Click "Analyze in Web App" from the popup or right-click menu to auto-fill messages and URLs here.',
  },
];

export function ExtensionCompanionModal({
  open,
  onClose,
  onTestHandoff,
}: ExtensionCompanionModalProps) {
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
      <div className="relative z-10 w-full max-w-2xl rounded-2xl border border-zinc-200 bg-white p-6 sm:p-7 shadow-xl max-h-[92vh] overflow-y-auto">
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

        {/* Features Grid */}
        <div className="mt-6 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          {FEATURES.map(({ Icon, title, description }) => (
            <div
              key={title}
              className="rounded-xl border border-zinc-200 bg-[#FAFAFA] p-4"
            >
              <div className="flex items-center gap-2 text-zinc-950">
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <h3 className="text-sm font-semibold text-zinc-950">{title}</h3>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-zinc-600">
                {description}
              </p>
            </div>
          ))}
        </div>

        {/* 3-Step Setup */}
        <div className="mt-6 rounded-xl border border-zinc-200 bg-zinc-50 p-5">
          <h3 className="text-xs font-semibold text-zinc-950">
            Quick 3-step setup
          </h3>
          <ol className="mt-3.5 space-y-3">
            {SETUP_STEPS.map((item) => (
              <li key={item.step} className="flex items-start gap-3">
                <span className="font-mono text-xs font-semibold text-zinc-950 tabular-nums pt-0.5 shrink-0">
                  {item.step}
                </span>
                <div>
                  <p className="text-xs font-semibold text-zinc-950">{item.title}</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-zinc-600">{item.detail}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>

        {/* Footer CTA */}
        <div className="mt-6 flex flex-col-reverse gap-3 border-t border-zinc-200 pt-5 sm:flex-row sm:items-center sm:justify-between">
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
              className="inline-flex items-center gap-2 rounded-lg bg-[#09090B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#27272A] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2 whitespace-nowrap cursor-pointer"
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
