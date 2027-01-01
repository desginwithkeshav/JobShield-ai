import React from 'react';
import { Ban, LogOut, ShieldCheck } from 'lucide-react';
import type { AppUser } from '../types/auth';

interface SuspendedScreenProps {
  user: AppUser;
  onSignOut: () => void;
}

export function SuspendedScreen({ user, onSignOut }: SuspendedScreenProps) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#FAFAFA] px-4 py-12 text-zinc-950">
      <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-red-200 bg-red-50 text-red-700">
          <Ban className="h-6 w-6" aria-hidden="true" />
        </div>

        <h1 className="mt-5 font-display text-2xl font-bold tracking-tight text-zinc-950">
          Account Suspended
        </h1>

        <p className="mt-3 text-sm leading-relaxed text-zinc-600">
          Your JobShield AI account has been suspended by an administrator. Access to the Dashboard, Smart Scanner, and Scan History is currently blocked.
        </p>

        <div className="mt-5 rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-xs text-zinc-600">
          <p className="font-mono font-semibold text-zinc-950 break-all">{user.email}</p>
          <p className="mt-1 text-zinc-500">
            Contact your administrator if you believe this suspension was made in error.
          </p>
        </div>

        <button
          type="button"
          onClick={onSignOut}
          className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#09090B] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#27272A] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2 cursor-pointer"
        >
          <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Sign Out</span>
        </button>

        <div className="mt-6 flex items-center justify-center gap-2 text-xs text-zinc-500">
          <span className="flex h-5 w-5 items-center justify-center rounded bg-[#09090B] text-white">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          <span className="font-semibold text-zinc-950">JobShield AI</span>
        </div>
      </div>
    </div>
  );
}
