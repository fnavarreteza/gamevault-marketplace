'use client';

import React, { use, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertCircle, Gamepad2 } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { resolveLocale } from '@/i18n/config';
import { getDictionary } from '@/i18n/dictionaries';

export default function AuthPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = use(params);
  const locale = resolveLocale(rawLocale);
  const dict = getDictionary(locale);
  const router = useRouter();
  const {
    user,
    profile,
    isConfigured,
    signInWithEmail,
    signUpWithEmail,
    signInWithGoogle,
  } = useAuth();

  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (mode === 'signin') {
        await signInWithEmail(email, password);
      } else {
        await signUpWithEmail(email, password, displayName);
      }
      router.push(`/${locale}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : dict.errors.generic;
      setError(
        msg === 'FIREBASE_NOT_CONFIGURED'
          ? dict.errors.firebaseNotConfigured
          : msg
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogle = async () => {
    setError(null);
    setSubmitting(true);
    try {
      await signInWithGoogle();
      router.push(`/${locale}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : dict.errors.generic;
      setError(
        msg === 'FIREBASE_NOT_CONFIGURED'
          ? dict.errors.firebaseNotConfigured
          : msg
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (user) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center">
        <div className="rounded-2xl border border-vault-border bg-vault-card p-8 space-y-4">
          <Gamepad2 className="mx-auto h-10 w-10 text-indigo-400" />
          <p className="text-sm text-slate-400">{dict.auth.alreadySignedIn}</p>
          <p className="text-lg font-bold text-white">
            {profile?.displayName || user.email}
          </p>
          <Link
            href={`/${locale}`}
            className="inline-block rounded-xl bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500"
          >
            {dict.auth.goToMarketplace}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <div className="rounded-2xl border border-vault-border bg-vault-card p-8 shadow-xl">
        <div className="text-center mb-6">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600">
            <Gamepad2 className="h-6 w-6 text-white" />
          </div>
          <h1 className="text-2xl font-extrabold text-white">
            {mode === 'signin' ? dict.auth.welcomeBack : dict.auth.createAccount}
          </h1>
          <p className="mt-1 text-xs text-slate-400">{dict.auth.subtitle}</p>
        </div>

        {!isConfigured && (
          <div className="mb-4 flex items-start gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <span>{dict.errors.firebaseNotConfigured}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'signup' && (
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">
                {dict.auth.displayName}
              </label>
              <input
                required
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full rounded-xl border border-vault-border bg-vault-bg px-3.5 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">
              {dict.auth.email}
            </label>
            <input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-vault-border bg-vault-bg px-3.5 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">
              {dict.auth.password}
            </label>
            <input
              required
              type="password"
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-vault-border bg-vault-bg px-3.5 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
            />
          </div>

          {error && (
            <p className="rounded-xl bg-rose-500/15 px-3 py-2 text-xs font-medium text-rose-300">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-indigo-600 py-3 text-sm font-bold text-white hover:bg-indigo-500 transition disabled:opacity-60"
          >
            {mode === 'signin' ? dict.auth.signInBtn : dict.auth.signUpBtn}
          </button>
        </form>

        <div className="my-5 flex items-center gap-3">
          <div className="h-px flex-1 bg-vault-border" />
          <span className="text-xs text-slate-500">
            {dict.auth.orContinueWith}
          </span>
          <div className="h-px flex-1 bg-vault-border" />
        </div>

        <button
          type="button"
          onClick={handleGoogle}
          disabled={submitting}
          className="w-full rounded-xl border border-vault-border bg-vault-surface py-2.5 text-sm font-semibold text-white hover:bg-vault-bg transition disabled:opacity-60"
        >
          {dict.auth.googleBtn}
        </button>

        <button
          type="button"
          onClick={() => {
            setMode((m) => (m === 'signin' ? 'signup' : 'signin'));
            setError(null);
          }}
          className="mt-5 block w-full text-center text-xs font-medium text-indigo-400 hover:text-indigo-300"
        >
          {mode === 'signin'
            ? dict.auth.switchToSignUp
            : dict.auth.switchToSignIn}
        </button>
      </div>
    </div>
  );
}
