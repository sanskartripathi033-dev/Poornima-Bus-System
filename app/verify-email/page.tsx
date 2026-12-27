'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertCircle, ArrowLeft, CheckCircle, Loader2, LogOut, MailCheck, RefreshCw } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import {
  sendVerificationEmailToCurrentUser,
  refreshCurrentUser,
  logOut,
  getAuthErrorMessage,
} from '@/lib/auth';
import { Button, InlineNotice } from '@/components/ui';

export default function VerifyEmailPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const [sending, setSending] = useState(false);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (authLoading || !user) return;
    if (user.emailVerified) {
      window.location.replace('/');
    }
  }, [authLoading, user]);

  useEffect(() => {
    if (authLoading || !user || user.emailVerified) return;
    let cancelled = false;
    (async () => {
      try {
        const fresh = await refreshCurrentUser();
        if (!cancelled && fresh?.emailVerified) {
          window.location.replace('/');
        }
      } catch {
        // The check button shows errors to the user.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [authLoading, user]);

  const handleResend = async () => {
    setError('');
    setMessage('');
    setSending(true);
    try {
      await sendVerificationEmailToCurrentUser();
      setMessage('Verification email sent. Check your inbox and spam folder.');
    } catch (err) {
      setError(getAuthErrorMessage(err));
    }
    setSending(false);
  };

  const handleCheck = async () => {
    setError('');
    setMessage('');
    setChecking(true);
    try {
      const fresh = await refreshCurrentUser();
      if (fresh?.emailVerified) {
        window.location.replace('/');
        return;
      }
      setError('Your email is not verified yet. Open the link in your email, then try again.');
    } catch (err) {
      setError(getAuthErrorMessage(err));
    }
    setChecking(false);
  };

  if (authLoading) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-canvas">
        <Loader2 className="h-5 w-5 animate-spin text-ink" />
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh items-center justify-center bg-canvas px-4 py-10">
      <div className="w-full max-w-md rounded-xl border border-line bg-surface p-6 sm:p-8">
        <span className="mb-4 flex h-10 w-10 items-center justify-center rounded-lg border border-line bg-canvas text-ink">
          <MailCheck className="h-5 w-5" />
        </span>

        {!user ? (
          <>
            <h1 className="text-xl font-extrabold tracking-tight text-ink">Verify your email</h1>
            <p className="mt-2 text-sm text-ink-2">
              Sign in with your account to continue. If you already opened the email link, sign in to enter the app.
            </p>
            <Link href="/login" className="mt-5 block">
              <Button variant="secondary" className="w-full">
                <ArrowLeft className="h-4 w-4" /> Go to sign in
              </Button>
            </Link>
          </>
        ) : (
          <>
            <p className="num text-[10px] font-bold uppercase tracking-[0.16em] text-off">Account check</p>
            <h1 className="mt-1 text-xl font-extrabold tracking-tight text-ink">Verify your email</h1>
            <p className="mt-2 text-sm text-ink-2">We sent a verification link to:</p>
            <p className="num mt-1 break-all text-sm font-semibold text-ink">{user.email}</p>

            <div className="mt-5">
              <InlineNotice tone="neutral">
                <ol className="list-decimal space-y-1 pl-4 text-sm">
                  <li>Open the email from PU DigiBus.</li>
                  <li>Click the verification link.</li>
                  <li>Return here and press the check button.</li>
                </ol>
              </InlineNotice>
            </div>

            {error && (
              <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-bad/25 bg-bad/5 px-3.5 py-3">
                <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0 text-bad" />
                <p className="text-sm font-medium text-bad">{error}</p>
              </div>
            )}
            {message && (
              <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-ok/25 bg-ok/5 px-3.5 py-3">
                <CheckCircle className="mt-0.5 h-4 w-4 flex-shrink-0 text-ok" />
                <p className="text-sm font-medium text-ink">{message}</p>
              </div>
            )}

            <div className="mt-5 space-y-2.5">
              <Button onClick={handleCheck} disabled={checking || sending} className="w-full py-2.5">
                {checking ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Checking
                  </>
                ) : (
                  <>
                    <CheckCircle className="h-4 w-4" /> I verified my email
                  </>
                )}
              </Button>
              <Button variant="secondary" onClick={handleResend} disabled={sending || checking} className="w-full py-2.5">
                {sending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Sending
                  </>
                ) : (
                  <>
                    <RefreshCw className="h-4 w-4" /> Resend verification email
                  </>
                )}
              </Button>
              <button
                type="button"
                onClick={async () => {
                  await logOut();
                  router.replace('/login');
                }}
                className="flex w-full items-center justify-center gap-2 rounded-lg py-2 text-xs font-semibold text-ink-2 hover:text-ink"
              >
                <LogOut className="h-3.5 w-3.5" /> Use another account
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
