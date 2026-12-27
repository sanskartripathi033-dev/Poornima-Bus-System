'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter, useSearchParams } from 'next/navigation';
import type { User } from 'firebase/auth';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Bus,
  CheckCircle,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  Navigation,
  ShieldCheck,
  Users,
} from 'lucide-react';
import {
  signInWithEmail,
  signInWithGoogle,
  resetPasswordForEmail,
  logOut,
  getAuthErrorMessage,
} from '@/lib/auth';
import { loginSchema, forgotPasswordSchema, zodErrorMap } from '@/lib/validation';
import { useAuth } from '@/context/AuthContext';
import { getAuthorizedStaff, getProfile } from '@/lib/firestore';
import { ROLE_HOME, UserRole } from '@/lib/types';
import { Button, Field, inputClass, cn } from '@/components/ui';

const OPERATIONS = [
  { no: '01', title: 'Digital bus passes', text: 'Eligibility checks, fee state and validity in one card.' },
  { no: '02', title: 'Live GPS tracking', text: 'Driver location, stop ETA and stale-signal warnings.' },
  { no: '03', title: 'Daily dispatch', text: 'Morning pick-up and evening drop assignments per route.' },
];

const ROLE_OPTIONS: {
  role: UserRole;
  label: string;
  icon: typeof Users;
  hint: string;
}[] = [
  {
    role: 'student',
    label: 'Student',
    icon: Users,
    hint: 'Open your bus pass, route briefing and live tracker.',
  },
  {
    role: 'driver',
    label: 'Driver',
    icon: Navigation,
    hint: 'Only emails approved by the transport office can open the driver console.',
  },
  {
    role: 'admin',
    label: 'Admin',
    icon: ShieldCheck,
    hint: 'Only emails in the approved staff list can open the admin console.',
  },
];

const ROLE_NAME: Record<UserRole, string> = {
  student: 'Student',
  driver: 'Driver',
  admin: 'Admin',
};

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const roleParam = searchParams.get('role');
  const initialRole: UserRole = roleParam === 'admin' || roleParam === 'driver' ? roleParam : 'student';
  const { user, profile, loading: authLoading, profileLoading } = useAuth();
  const [selectedRole, setSelectedRole] = useState<UserRole>(initialRole);
  const [mode, setMode] = useState<'signin' | 'forgot'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [formLoading, setFormLoading] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState('');

  // Role-aware redirect once session + profile are resolved.
  useEffect(() => {
    if (authLoading || !user || formLoading) return;
    if (!user.emailVerified) {
      router.replace('/verify-email');
      return;
    }
    if (profileLoading || !profile || !profile.is_active) return;
    router.replace(ROLE_HOME[profile.role]);
  }, [authLoading, formLoading, profile, profileLoading, router, user]);

  const chooseRole = (role: UserRole) => {
    setSelectedRole(role);
    setError('');
    setNotice('');
    setFieldErrors({});
  };

  // Checks the chosen tab against the account role and the authorized_staff
  // allowlist. Returns an error message when the tab is not allowed.
  const verifySelectedRole = async (account: User): Promise<string | null> => {
    if (!account.emailVerified || !account.email) return null;
    try {
      const [prof, staff] = await Promise.all([
        getProfile(account.uid),
        getAuthorizedStaff(account.email),
      ]);
      const activeStaff = staff && staff.is_active ? staff : null;
      const actualRole: UserRole | null = activeStaff ? activeStaff.role : prof ? 'student' : null;

      if (!actualRole) {
        if (selectedRole !== 'student') {
          return `This email is not authorized for the ${ROLE_NAME[selectedRole]} console.`;
        }
        return null;
      }
      if (actualRole !== selectedRole) {
        if (actualRole === 'student') {
          return `This email is not authorized for the ${ROLE_NAME[selectedRole]} console.`;
        }
        return `This email opens the ${ROLE_NAME[actualRole]} console. Select the ${ROLE_NAME[actualRole]} tab and sign in again.`;
      }
      return null;
    } catch {
      // If the allowlist cannot be read, let the normal flow show the result.
      return null;
    }
  };

  const sessionError =
    user && user.emailVerified && !profileLoading && !profile
      ? 'No transport profile found for this account. Contact the transport office.'
      : user && user.emailVerified && !profileLoading && profile && !profile.is_active
        ? 'This account is deactivated. Contact the transport office.'
        : '';
  const shownError = error || sessionError;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      setFieldErrors(zodErrorMap(parsed.error));
      return;
    }
    setFieldErrors({});
    setFormLoading(true);
    try {
      const cred = await signInWithEmail(parsed.data.email, parsed.data.password);
      const roleError = await verifySelectedRole(cred.user);
      if (roleError) {
        await logOut();
        setError(roleError);
        setFormLoading(false);
        return;
      }
      setFormLoading(false);
      // The effect above redirects after the profile loads.
    } catch (err) {
      setError(getAuthErrorMessage(err));
      setFormLoading(false);
    }
  };

  const handleGoogle = async () => {
    setError('');
    setFormLoading(true);
    try {
      const result = await signInWithGoogle();
      const roleError = await verifySelectedRole(result.user);
      if (roleError) {
        await logOut();
        setError(roleError);
        setFormLoading(false);
        return;
      }
      setFormLoading(false);
    } catch (err) {
      setError(getAuthErrorMessage(err));
      setFormLoading(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    const parsed = forgotPasswordSchema.safeParse({ email });
    if (!parsed.success) {
      setFieldErrors(zodErrorMap(parsed.error));
      return;
    }
    setFieldErrors({});
    setFormLoading(true);
    try {
      await resetPasswordForEmail(parsed.data.email);
      setNotice('Password reset link sent. Check your inbox and spam folder.');
    } catch (err) {
      const code = (err as { code?: string }).code;
      if (code === 'auth/user-not-found') {
        // Do not reveal whether an account exists.
        setNotice('If an account exists for this email, a reset link has been sent.');
      } else {
        setError(getAuthErrorMessage(err));
      }
    }
    setFormLoading(false);
  };

  if (authLoading) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-canvas">
        <div className="flex flex-col items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-ink text-white">
            <Bus className="h-5 w-5" />
          </span>
          <Loader2 className="h-4 w-4 animate-spin text-ink" />
          <p className="num text-[10px] font-bold uppercase tracking-[0.16em] text-off">Restoring session</p>
        </div>
      </div>
    );
  }

  return (
    <div className="grid min-h-dvh bg-canvas/60 lg:grid-cols-[1.05fr_1fr]">
      {/* Editorial side */}
      <section className="relative hidden flex-col justify-between overflow-hidden border-r border-line bg-surface p-10 lg:flex xl:p-14">
        <Image
          src="/poornima-university.webp"
          alt="Poornima University campus, Jaipur"
          fill
          priority
          sizes="55vw"
          className="object-cover object-center"
        />
        <div
          className="absolute inset-0 bg-gradient-to-b from-surface/95 via-surface/85 to-surface/80"
          aria-hidden="true"
        />
        <div className="relative z-10 flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-ink text-white">
            <Bus className="h-4 w-4" />
          </span>
          <div>
            <p className="text-sm font-extrabold leading-tight tracking-tight text-ink">PU DigiBus</p>
            <p className="num text-[9px] uppercase tracking-[0.16em] text-off">Poornima University · Jaipur</p>
          </div>
        </div>

        <div className="relative z-10 max-w-xl py-10">
          <p className="num mb-4 text-[10px] font-bold uppercase tracking-[0.2em] text-off">
            Transport operations · Est. campus network
          </p>
          <h1 className="text-4xl font-extrabold leading-[1.08] tracking-tight text-ink xl:text-5xl">
            Campus transit,
            <br />
            on the clock.
          </h1>
          <p className="mt-5 max-w-md text-sm leading-relaxed text-ink-2">
            One operational console for administrators, drivers and students. Routes, passes,
            dispatch and live GPS stay in sync from the first pick-up to the last drop.
          </p>

          <div className="mt-10 border-t border-line">
            {OPERATIONS.map((item) => (
              <div key={item.no} className="flex items-baseline gap-5 border-b border-line py-4">
                <span className="num text-[11px] font-bold text-off">{item.no}</span>
                <div>
                  <p className="text-sm font-bold text-ink">{item.title}</p>
                  <p className="mt-0.5 text-xs text-ink-2">{item.text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="relative z-10 flex items-center justify-between text-[10px] text-off">
          <span className="num uppercase tracking-[0.14em]">Poornima University · Transport Office</span>
          <span className="num uppercase tracking-[0.14em]">Jaipur, Rajasthan</span>
        </div>
      </section>

      {/* Form side */}
      <section className="relative flex items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-[420px]">
          <div className="mb-6 flex items-center gap-3 lg:hidden">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-ink text-white">
              <Bus className="h-4 w-4" />
            </span>
            <span>
              <span className="block text-sm font-extrabold leading-tight text-ink">PU DigiBus</span>
              <span className="num block text-[9px] uppercase tracking-[0.14em] text-off">Poornima University</span>
            </span>
          </div>

          <div className="relative mb-4 h-28 overflow-hidden rounded-xl border border-line lg:hidden">
            <Image
              src="/poornima-university.webp"
              alt="Poornima University campus, Jaipur"
              fill
              priority
              sizes="100vw"
              className="object-cover object-center"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-surface/80 to-surface/20" aria-hidden="true" />
          </div>

          <div className="rounded-xl border border-line bg-surface p-6 sm:p-8">
            {mode === 'signin' ? (
              <>
                <p className="num text-[10px] font-bold uppercase tracking-[0.16em] text-off">Sign in</p>
                <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-ink">Welcome back</h2>
                <p className="mt-1 text-sm text-ink-2">
                  Choose your console, then use your university email and password.
                </p>

                <div
                  role="tablist"
                  aria-label="Choose your role"
                  className="mt-5 grid grid-cols-3 gap-1 rounded-xl border border-line bg-canvas p-1"
                >
                  {ROLE_OPTIONS.map(({ role, label, icon: Icon }) => (
                    <button
                      key={role}
                      type="button"
                      role="tab"
                      aria-selected={selectedRole === role}
                      onClick={() => chooseRole(role)}
                      className={cn(
                        'flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-semibold transition-colors',
                        selectedRole === role
                          ? 'bg-ink text-white shadow-sm'
                          : 'text-ink-2 hover:text-ink'
                      )}
                    >
                      <Icon className="h-3.5 w-3.5" /> {label}
                    </button>
                  ))}
                </div>
                <p className="mt-2 text-xs leading-relaxed text-ink-2">
                  {ROLE_OPTIONS.find((item) => item.role === selectedRole)?.hint}
                </p>
                {selectedRole !== 'student' && (
                  <p className="mt-2 flex items-start gap-1.5 rounded-lg border border-line bg-canvas px-3 py-2 text-[11px] leading-relaxed text-ink-2">
                    <ShieldCheck className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-off" />
                    Ask the transport office to add your email to the approved staff list.
                  </p>
                )}

                {shownError && (
                  <div className="mt-5 flex items-start gap-2.5 rounded-lg border border-bad/25 bg-bad/5 px-3.5 py-3">
                    <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0 text-bad" />
                    <div className="flex-1">
                      <p className="text-sm font-medium text-bad">{shownError}</p>
                      {sessionError && user && (
                        <button
                          type="button"
                          onClick={() => {
                            void logOut();
                            setError('');
                            setPassword('');
                          }}
                          className="mt-1 text-xs font-semibold underline underline-offset-2"
                        >
                          Sign out of this account
                        </button>
                      )}
                    </div>
                  </div>
                )}

                <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
                  <Field label="Email address" htmlFor="email" error={fieldErrors.email}>
                    <div className="relative">
                      <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-off" />
                      <input
                        id="email"
                        type="email"
                        autoComplete="email"
                        placeholder="name@poornima.edu.in"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className={cn(inputClass, 'pl-9')}
                        required
                      />
                    </div>
                  </Field>

                  <Field label="Password" htmlFor="password" error={fieldErrors.password}>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-off" />
                      <input
                        id="password"
                        type={showPass ? 'text' : 'password'}
                        autoComplete="current-password"
                        placeholder="••••••••"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className={cn(inputClass, 'pl-9 pr-10')}
                        required
                        minLength={6}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPass((v) => !v)}
                        aria-label={showPass ? 'Hide password' : 'Show password'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-off transition-colors hover:text-ink"
                      >
                        {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </Field>

                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        setMode('forgot');
                        setError('');
                        setFieldErrors({});
                      }}
                      className="text-xs font-semibold text-ink-2 underline-offset-2 hover:text-ink hover:underline"
                    >
                      Forgot password?
                    </button>
                  </div>

                  <Button type="submit" disabled={formLoading} className="w-full py-2.5">
                    {formLoading ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" /> Signing in
                      </>
                    ) : (
                      <>
                        Sign in <ArrowRight className="h-4 w-4" />
                      </>
                    )}
                  </Button>
                </form>

                <div className="my-5 flex items-center gap-3">
                  <span className="h-px flex-1 bg-line" />
                  <span className="num text-[9px] font-bold uppercase tracking-[0.14em] text-off">or</span>
                  <span className="h-px flex-1 bg-line" />
                </div>

                <Button
                  type="button"
                  variant="secondary"
                  disabled={formLoading}
                  onClick={handleGoogle}
                  className="w-full"
                >
                  <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                  </svg>
                  Continue with Google
                </Button>

                <div className="mt-6 border-t border-line pt-4 text-center">
                  {selectedRole === 'student' ? (
                    <Link
                      href="/signup"
                      className="text-sm font-semibold text-ink underline-offset-4 hover:underline"
                    >
                      New student? Create an account
                    </Link>
                  ) : (
                    <p className="text-xs text-ink-2">
                      Staff accounts are created and approved by the transport office.
                    </p>
                  )}
                </div>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setMode('signin');
                    setError('');
                    setNotice('');
                    setFieldErrors({});
                  }}
                  className="mb-4 inline-flex items-center gap-1.5 text-xs font-semibold text-ink-2 hover:text-ink"
                >
                  <ArrowLeft className="h-3.5 w-3.5" /> Back to sign in
                </button>
                <p className="num text-[10px] font-bold uppercase tracking-[0.16em] text-off">Recovery</p>
                <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-ink">Reset password</h2>
                <p className="mt-1 text-sm text-ink-2">
                  Enter your account email. Firebase will send a secure reset link.
                </p>

                {notice && (
                  <div className="mt-5 flex items-start gap-2.5 rounded-lg border border-ok/25 bg-ok/5 px-3.5 py-3">
                    <CheckCircle className="mt-0.5 h-4 w-4 flex-shrink-0 text-ok" />
                    <p className="text-sm font-medium text-ink">{notice}</p>
                  </div>
                )}
                {error && (
                  <div className="mt-5 flex items-start gap-2.5 rounded-lg border border-bad/25 bg-bad/5 px-3.5 py-3">
                    <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0 text-bad" />
                    <p className="text-sm font-medium text-bad">{error}</p>
                  </div>
                )}

                <form onSubmit={handleForgot} className="mt-5 space-y-4" noValidate>
                  <Field label="Email address" htmlFor="reset-email" error={fieldErrors.email}>
                    <input
                      id="reset-email"
                      type="email"
                      autoComplete="email"
                      placeholder="name@poornima.edu.in"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className={inputClass}
                      required
                    />
                  </Field>
                  <Button type="submit" disabled={formLoading} className="w-full py-2.5">
                    {formLoading ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" /> Sending link
                      </>
                    ) : (
                      'Send reset link'
                    )}
                  </Button>
                </form>
              </>
            )}
          </div>

          <p className="mt-4 text-center text-[11px] leading-relaxed text-off">
            Admin and driver accounts are created by the transport office. Students can sign up
            with their university email.
          </p>
        </div>
      </section>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center bg-canvas">
          <Loader2 className="h-4 w-4 animate-spin text-ink" />
        </div>
      }
    >
      <LoginContent />
    </Suspense>
  );
}
