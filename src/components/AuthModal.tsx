import React, { useState } from 'react';
import {
  AlertCircle,
  Eye,
  EyeOff,
  Loader2,
  Shield,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import { isLiveFirebaseActive } from '../lib/firebase';
import {
  signInAsDemoRole,
  signInWithEmail,
  signInWithGoogle,
  signUpWithEmail,
} from '../services/authService';
import type { AppUser } from '../types/auth';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  onAuthenticated: (user: AppUser) => void;
  onContinueAsGuest: () => void;
  reason?: string;
}

export function AuthModal({
  open,
  onClose,
  onAuthenticated,
  onContinueAsGuest,
  reason,
}: AuthModalProps) {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const user =
        mode === 'signin'
          ? await signInWithEmail(email, password)
          : await signUpWithEmail(displayName, email, password);
      onAuthenticated(user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    setError(null);
    setLoading(true);
    try {
      const user = await signInWithGoogle();
      onAuthenticated(user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async (role: 'user' | 'admin') => {
    setError(null);
    setLoading(true);
    try {
      const user = await signInAsDemoRole(role);
      onAuthenticated(user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start demo session.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/40 p-4 backdrop-blur-sm"
    >
      <div className="relative w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 sm:p-7 shadow-xl max-h-[92vh] overflow-y-auto">
        <button
          type="button"
          aria-label="Close sign in dialog"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-950 transition-colors cursor-pointer"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>

        <div className="flex items-center gap-2.5 pr-8">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#09090B] text-white">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          </span>
          <h2 id="auth-modal-title" className="font-display text-xl font-bold text-zinc-950">
            {mode === 'signin' ? 'Sign in to JobShield AI' : 'Create your account'}
          </h2>
        </div>

        <p className="mt-2 text-xs leading-relaxed text-zinc-600">
          {reason || 'Sync your scan history across devices and flag anonymized scam patterns.'}
        </p>

        {!isLiveFirebaseActive && (
          <div className="mt-4 rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 text-xs leading-relaxed text-zinc-700">
            <p className="font-semibold text-zinc-950">Local Demo Mode Active</p>
            <p className="mt-1 text-zinc-600">
              Firebase keys in <span className="font-mono font-medium text-zinc-950">src/lib/firebase.ts</span> still use placeholders. Test instantly as a Demo User or Admin below, or paste your Firebase config to switch to live Auth &amp; Firestore.
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={loading}
                onClick={() => handleDemoLogin('user')}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs font-semibold text-zinc-950 hover:bg-zinc-100 transition-colors cursor-pointer disabled:opacity-50"
              >
                <User className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Demo User</span>
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={() => handleDemoLogin('admin')}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#09090B] px-3 py-2 text-xs font-semibold text-white hover:bg-[#27272A] transition-colors cursor-pointer disabled:opacity-50"
              >
                <Shield className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Demo Admin</span>
              </button>
            </div>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {/* Mode Switch */}
        <div className="mt-5 grid grid-cols-2 gap-1 rounded-lg border border-zinc-200 bg-zinc-100 p-1">
          <button
            type="button"
            onClick={() => {
              setMode('signin');
              setError(null);
            }}
            className={`rounded-md py-2 text-xs font-semibold transition-colors cursor-pointer ${
              mode === 'signin' ? 'bg-[#09090B] text-white' : 'text-zinc-600 hover:text-zinc-950'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('signup');
              setError(null);
            }}
            className={`rounded-md py-2 text-xs font-semibold transition-colors cursor-pointer ${
              mode === 'signup' ? 'bg-[#09090B] text-white' : 'text-zinc-600 hover:text-zinc-950'
            }`}
          >
            Sign Up
          </button>
        </div>

        {/* Google Sign-In */}
        <button
          type="button"
          disabled={loading}
          onClick={handleGoogle}
          className="mt-4 flex w-full items-center justify-center gap-2.5 rounded-lg border border-zinc-300 bg-white px-4 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-zinc-50 hover:border-zinc-400 transition-colors cursor-pointer disabled:opacity-50"
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
            <path
              fill="#EA4335"
              d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.8-5.5 3.8-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.9 1.5l2.7-2.6C16.9 3.2 14.7 2.2 12 2.2 6.6 2.2 2.2 6.6 2.2 12S6.6 21.8 12 21.8c6.9 0 9.6-4.8 9.6-7.3 0-.5-.1-.9-.1-1.3H12z"
            />
          </svg>
          <span>{isLiveFirebaseActive ? 'Continue with Google' : 'Continue with Google (Demo)'}</span>
        </button>

        <div className="my-4 flex items-center gap-3 text-[11px] font-medium text-zinc-500">
          <span className="h-px flex-1 bg-zinc-200" />
          <span>or with email</span>
          <span className="h-px flex-1 bg-zinc-200" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === 'signup' && (
            <div>
              <label htmlFor="auth-name" className="block text-xs font-semibold text-zinc-950">
                Full name
              </label>
              <input
                id="auth-name"
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Jordan Taylor"
                className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3.5 py-2.5 text-sm text-zinc-950 placeholder-zinc-500 focus:border-zinc-950 focus:outline-none focus:ring-2 focus:ring-black"
              />
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="block text-xs font-semibold text-zinc-950">
              Email address
            </label>
            <input
              id="auth-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3.5 py-2.5 text-sm text-zinc-950 placeholder-zinc-500 focus:border-zinc-950 focus:outline-none focus:ring-2 focus:ring-black"
            />
          </div>

          <div>
            <label htmlFor="auth-password" className="block text-xs font-semibold text-zinc-950">
              Password
            </label>
            <div className="relative mt-1">
              <input
                id="auth-password"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="w-full rounded-lg border border-zinc-300 bg-white px-3.5 py-2.5 pr-10 text-sm text-zinc-950 placeholder-zinc-500 focus:border-zinc-950 focus:outline-none focus:ring-2 focus:ring-black"
              />
              <button
                type="button"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showPassword}
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute inset-y-0 right-0 flex items-center px-3 text-zinc-500 hover:text-zinc-950 transition-colors focus-visible:outline-none focus-visible:text-zinc-950 cursor-pointer"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4 shrink-0" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4 shrink-0" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="mt-1 flex w-full items-center justify-center gap-2 rounded-lg bg-[#09090B] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#27272A] transition-colors cursor-pointer disabled:opacity-50"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            <span>{mode === 'signin' ? 'Sign In' : 'Create Account'}</span>
          </button>
        </form>

        <div className="mt-4 border-t border-zinc-200 pt-3.5 text-center">
          <button
            type="button"
            onClick={onContinueAsGuest}
            className="text-xs font-medium text-zinc-600 hover:text-zinc-950 transition-colors cursor-pointer"
          >
            Continue as Guest (local storage only)
          </button>
        </div>
      </div>
    </div>
  );
}
