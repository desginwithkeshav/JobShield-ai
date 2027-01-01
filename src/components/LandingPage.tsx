import React, { useState } from 'react';
import {
  ArrowRight,
  Chrome,
  FileSearch,
  Globe,
  Lock,
  MessageSquareText,
  ShieldCheck,
} from 'lucide-react';

interface LandingPageProps {
  onLaunch: (initialTab?: 'message' | 'document' | 'url') => void;
  onOpenAuth?: () => void;
  onOpenExtension?: () => void;
  signedInEmail?: string | null;
}

export function LandingPage({ onLaunch, onOpenAuth, onOpenExtension, signedInEmail }: LandingPageProps) {
  const [heroImgError, setHeroImgError] = useState(false);
  const [featureImgError, setFeatureImgError] = useState(false);

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-zinc-950">
      {/* Top Bar Contract: 3 zones — wordmark, concise links, 1 primary CTA */}
      <header className="sticky top-0 z-30 border-b border-zinc-200 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3.5 sm:gap-8 sm:px-6 sm:py-4">
          <a
            href="#top"
            className="flex items-center gap-2 text-base font-bold tracking-tight text-zinc-950 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black rounded-md sm:gap-2.5 sm:text-lg"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#09090B] text-white shrink-0">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="font-display">JobShield AI</span>
          </a>

          <nav aria-label="Primary" className="hidden md:flex items-center gap-7 text-sm font-medium text-zinc-600">
            <a href="#capabilities" className="hover:text-zinc-950 transition-colors whitespace-nowrap shrink-0">
              Capabilities
            </a>
            <a href="#how-it-works" className="hover:text-zinc-950 transition-colors whitespace-nowrap shrink-0">
              How It Works
            </a>
            <a href="#safety" className="hover:text-zinc-950 transition-colors whitespace-nowrap shrink-0">
              Safety Principles
            </a>
          </nav>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {onOpenExtension && (
              <button
                type="button"
                onClick={onOpenExtension}
                aria-label="Browser Extension"
                title="Browser Extension"
                className="inline-flex items-center gap-2 rounded-lg border border-zinc-300 bg-white px-2.5 py-2 text-xs font-medium text-zinc-950 transition-colors hover:bg-zinc-50 hover:border-zinc-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black whitespace-nowrap shrink-0 cursor-pointer sm:px-3 sm:text-sm"
              >
                <Chrome className="h-4 w-4 text-zinc-950 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">Browser Extension</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onLaunch()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#09090B] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#27272A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2 whitespace-nowrap shrink-0 cursor-pointer sm:gap-2 sm:px-4 sm:text-sm"
            >
              <span className="hidden sm:inline">Launch Scanner</span>
              <span className="sm:hidden">Launch</span>
              <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      <main id="top">
        {/* Hero Section */}
        <section className="mx-auto max-w-6xl px-6 pt-16 pb-20 lg:pt-24 lg:pb-24">
          <div className="grid grid-cols-1 items-stretch gap-12 lg:grid-cols-12">
            <div className="flex flex-col justify-center lg:col-span-6">
              <p className="text-sm font-medium text-zinc-600">
                Internship &amp; Job Scam Detector
              </p>
              <h1 className="mt-4 font-display text-[clamp(2.25rem,4.2vw,3.65rem)] font-bold leading-[1.08] tracking-tight text-zinc-950">
                Verify job offers before you pay, reply, or share personal data.
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-zinc-600">
                Inspect suspicious recruitment messages, uploaded PDF or image offer letters, and hiring URLs. JobShield AI pairs fast local risk rules with multimodal document inspection and live web verification to produce calm, evidence-based risk reports.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => onLaunch('message')}
                  className="inline-flex items-center gap-2.5 rounded-lg bg-[#09090B] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#27272A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2 whitespace-nowrap cursor-pointer"
                >
                  <span>Launch Scanner</span>
                  <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                </button>
                <a
                  href="#capabilities"
                  className="inline-flex items-center gap-2 rounded-lg border border-zinc-300 bg-white px-5 py-3 text-sm font-medium text-zinc-950 transition-colors hover:bg-zinc-50 hover:border-zinc-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black whitespace-nowrap"
                >
                  Explore Capabilities
                </a>
                {onOpenAuth && !signedInEmail && (
                  <button
                    type="button"
                    onClick={onOpenAuth}
                    className="text-sm font-semibold text-zinc-950 underline-offset-4 hover:underline transition-colors whitespace-nowrap cursor-pointer px-1"
                  >
                    Sign In
                  </button>
                )}
              </div>

              <div className="mt-10 flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-zinc-500">
                <span className="whitespace-nowrap">Messages &amp; JDs</span>
                <span aria-hidden="true">·</span>
                <span className="whitespace-nowrap">PDF &amp; Image Offers</span>
                <span aria-hidden="true">·</span>
                <span className="whitespace-nowrap">URL Verification</span>
                <span aria-hidden="true">·</span>
                <span className="whitespace-nowrap">No Passwords or OTPs</span>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative h-full min-h-[300px] overflow-hidden rounded-2xl border border-zinc-200 bg-zinc-950 shadow-sm">
                {!heroImgError ? (
                  <img
                    src="/src/assets/images/hero_cyber_shield_1798574931981.jpg"
                    alt="Geometric glass shield prism symbolizing JobShield AI document and message verification"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgError(true)}
                    className="h-full w-full object-cover object-[82%_center] grayscale contrast-110"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-zinc-950 p-10">
                    <ShieldCheck className="h-24 w-24 text-white/80" aria-hidden="true" />
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Capabilities — Asymmetric Bento Layout */}
        <section id="capabilities" className="border-t border-zinc-200 bg-white py-20">
          <div className="mx-auto max-w-6xl px-6">
            <div className="max-w-2xl">
              <h2 className="font-display text-3xl font-bold tracking-tight text-zinc-950">
                Three ways to verify a recruiting lead
              </h2>
              <p className="mt-3 text-base text-zinc-600">
                Every scan combines deterministic pattern rules with AI-assisted evidence analysis and explicit confidence disclosures.
              </p>
            </div>

            <div className="mt-12 grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* Primary Wide Feature Card */}
              <div className="flex flex-col justify-between overflow-hidden rounded-2xl border border-zinc-200 bg-[#FAFAFA] p-7 shadow-sm lg:col-span-7">
                <div>
                  <p className="font-mono text-xs font-medium text-zinc-500">01. Offer Letter Vision</p>
                  <h3 className="mt-2 font-display text-2xl font-semibold text-zinc-950">
                    Inspect PDF &amp; image offer letters
                  </h3>
                  <p className="mt-3 max-w-lg text-sm leading-relaxed text-zinc-600">
                    Upload offer letters up to 10 MB in PDF, PNG, JPEG, or WebP format. Multimodal vision inspects letterhead consistency, unusual payment clauses, personal contact emails, and urgent transfer demands—even when details are baked into an image.
                  </p>
                  <div className="mt-6">
                    <button
                      type="button"
                      onClick={() => onLaunch('document')}
                      className="inline-flex items-center gap-2 text-sm font-semibold text-zinc-950 hover:underline underline-offset-4 transition-colors cursor-pointer"
                    >
                      <FileSearch className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Open Document Scanner</span>
                      <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div className="mt-8 overflow-hidden rounded-xl border border-zinc-200 bg-zinc-950 aspect-[16/9]">
                  {!featureImgError ? (
                    <img
                      src="/src/assets/images/cyber_threat_lattice_1798574931021.jpg"
                      alt="Layered glass document planes being scanned optically"
                      referrerPolicy="no-referrer"
                      onError={() => setFeatureImgError(true)}
                      className="h-full w-full object-cover grayscale contrast-110"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-zinc-950">
                      <FileSearch className="h-14 w-14 text-white/70" aria-hidden="true" />
                    </div>
                  )}
                </div>
              </div>

              {/* Stacked Secondary Cards */}
              <div className="flex flex-col gap-6 lg:col-span-5">
                <div className="flex flex-1 flex-col justify-between rounded-2xl border border-zinc-200 bg-[#FAFAFA] p-7 shadow-sm">
                  <div>
                    <p className="font-mono text-xs font-medium text-zinc-500">02. Message &amp; JD Analysis</p>
                    <h3 className="mt-2 font-display text-xl font-semibold text-zinc-950">
                      Recruitment emails, DMs &amp; listings
                    </h3>
                    <p className="mt-3 text-sm leading-relaxed text-zinc-600">
                      Paste WhatsApp texts, Telegram threads, LinkedIn messages, or full job descriptions. Instant local checks highlight upfront fees, personal webmail domains claiming major brands, urgency pressure, and unrealistic pay claims.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onLaunch('message')}
                    className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-zinc-950 hover:underline underline-offset-4 transition-colors self-start cursor-pointer"
                  >
                    <MessageSquareText className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Open Message Scanner</span>
                    <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                  </button>
                </div>

                <div className="flex flex-1 flex-col justify-between rounded-2xl border border-zinc-200 bg-[#FAFAFA] p-7 shadow-sm">
                  <div>
                    <p className="font-mono text-xs font-medium text-zinc-500">03. Live Web Verification</p>
                    <h3 className="mt-2 font-display text-xl font-semibold text-zinc-950">
                      Job URL &amp; domain alignment
                    </h3>
                    <p className="mt-3 text-sm leading-relaxed text-zinc-600">
                      Validate suspicious links without executing page scripts. Public search grounding cross-checks the company domain, official career page presence, recruiter email domain match, and documented scam advisories.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onLaunch('url')}
                    className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-zinc-950 hover:underline underline-offset-4 transition-colors self-start cursor-pointer"
                  >
                    <Globe className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Open URL Verifier</span>
                    <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section id="how-it-works" className="border-t border-zinc-200 bg-[#FAFAFA] py-20">
          <div className="mx-auto max-w-6xl px-6">
            <h2 className="font-display text-3xl font-bold tracking-tight text-zinc-950">
              Transparent hybrid scoring
            </h2>
            <p className="mt-3 max-w-2xl text-base text-zinc-600">
              Instead of an opaque verdict, every report breaks down exactly which indicators came from deterministic checks versus contextual analysis.
            </p>

            <div className="mt-12 grid grid-cols-1 gap-8 md:grid-cols-3">
              <div className="border-t border-zinc-300 pt-6">
                <p className="font-mono text-sm font-semibold text-zinc-950 tabular-nums">01</p>
                <h3 className="mt-3 font-display text-lg font-semibold text-zinc-950">
                  Instant rule screening
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-600">
                  Client-side checks immediately flag known pressure patterns: registration fees, OTP requests, personal email impersonation, off-platform Telegram loops, and free site-builder URLs.
                </p>
              </div>
              <div className="border-t border-zinc-300 pt-6">
                <p className="font-mono text-sm font-semibold text-zinc-950 tabular-nums">02</p>
                <h3 className="mt-3 font-display text-lg font-semibold text-zinc-950">
                  Evidence-backed AI inspection
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-600">
                  Server-side analysis reads nuanced context, inspects uploaded offer letter visuals, and runs live public search grounding for URLs—citing external links whenever verified.
                </p>
              </div>
              <div className="border-t border-zinc-300 pt-6">
                <p className="font-mono text-sm font-semibold text-zinc-950 tabular-nums">03</p>
                <h3 className="mt-3 font-display text-lg font-semibold text-zinc-950">
                  Actionable, local history
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-600">
                  Review your 0–100 score, check off verification steps, copy or export structured Markdown/JSON reports, and revisit past checks stored securely in your workspace.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Safety Principles */}
        <section id="safety" className="border-t border-zinc-200 bg-white py-20">
          <div className="mx-auto max-w-6xl px-6">
            <div className="flex flex-col justify-between gap-8 rounded-2xl border border-zinc-200 bg-[#FAFAFA] p-8 shadow-sm lg:flex-row lg:items-center lg:p-10">
              <div className="max-w-2xl">
                <div className="inline-flex items-center gap-2 text-sm font-semibold text-zinc-950">
                  <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Safety &amp; Objectivity Commitment</span>
                </div>
                <h2 className="mt-3 font-display text-2xl font-bold tracking-tight text-zinc-950">
                  Measured risk language, never guesswork
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-zinc-600">
                  JobShield AI never labels a company or person definitively fraudulent without concrete evidence. Every report clearly displays its confidence level, lists verification limitations (such as private links that cannot be crawled), and never requests passwords, OTPs, or payment details.
                </p>
              </div>
              <div className="shrink-0">
                <button
                  type="button"
                  onClick={() => onLaunch()}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#09090B] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#27272A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2 whitespace-nowrap cursor-pointer"
                >
                  <span>Open Workspace</span>
                  <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-zinc-200 bg-white py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-6 text-xs text-zinc-500 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2">
            <span className="flex h-5 w-5 items-center justify-center rounded bg-[#09090B] text-white shrink-0">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <span className="font-semibold text-zinc-950">JobShield AI</span>
            <span aria-hidden="true">·</span>
            <span>Evidence-based recruitment risk assessment</span>
          </div>
          <p>Never share OTPs, passwords, or upfront fees with recruiters.</p>
        </div>
      </footer>
    </div>
  );
}
