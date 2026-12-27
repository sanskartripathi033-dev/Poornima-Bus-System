'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  ArrowLeft,
  Bus,
  Eye,
  EyeOff,
  Loader2,
  UserPlus,
} from 'lucide-react';
import { registerStudentWithEmail, getAuthErrorMessage } from '@/lib/auth';
import { signupSchema, zodErrorMap } from '@/lib/validation';
import { useAuth } from '@/context/AuthContext';
import { ROLE_HOME } from '@/lib/types';
import { Button, Field, inputClass } from '@/components/ui';

export default function SignupPage() {
  const router = useRouter();
  const { user, profile, loading: authLoading, profileLoading } = useAuth();
  const [form, setForm] = useState({
    full_name: '',
    enrollment_no: '',
    department: '',
    phone: '',
    email: '',
    password: '',
  });
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (authLoading || !user) return;
    if (!user.emailVerified) {
      router.replace('/verify-email');
      return;
    }
    if (profileLoading || !profile) return;
    router.replace(ROLE_HOME[profile.role]);
  }, [authLoading, profile, profileLoading, router, user]);

  const update = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((prev) => ({ ...prev, [key]: e.target.value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const parsed = signupSchema.safeParse(form);
    if (!parsed.success) {
      setFieldErrors(zodErrorMap(parsed.error));
      return;
    }
    setFieldErrors({});
    setLoading(true);
    try {
      await registerStudentWithEmail(parsed.data);
      router.replace('/verify-email');
    } catch (err) {
      setError(getAuthErrorMessage(err));
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-dvh items-center justify-center bg-canvas px-4 py-10">
      <div className="w-full max-w-[480px]">
        <Link
          href="/login"
          className="mb-5 inline-flex items-center gap-1.5 text-xs font-semibold text-ink-2 hover:text-ink"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to sign in
        </Link>

        <div className="rounded-xl border border-line bg-surface p-6 sm:p-8">
          <div className="mb-5 flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-ink text-white">
              <Bus className="h-4 w-4" />
            </span>
            <span>
              <span className="block text-sm font-extrabold leading-tight text-ink">PU DigiBus</span>
              <span className="num block text-[9px] uppercase tracking-[0.14em] text-off">Student registration</span>
            </span>
          </div>

          <p className="num text-[10px] font-bold uppercase tracking-[0.16em] text-off">New account</p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-ink">Create student account</h1>
          <p className="mt-1 text-sm text-ink-2">
            Your pass and bus assignment are issued by the transport office after registration.
          </p>

          {error && (
            <div className="mt-5 flex items-start gap-2.5 rounded-lg border border-bad/25 bg-bad/5 px-3.5 py-3">
              <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0 text-bad" />
              <p className="text-sm font-medium text-bad">{error}</p>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
            <Field label="Full name" htmlFor="full_name" error={fieldErrors.full_name}>
              <input
                id="full_name"
                value={form.full_name}
                onChange={update('full_name')}
                autoComplete="name"
                className={inputClass}
                placeholder="Aarav Mehta"
                required
              />
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Enrollment number" htmlFor="enrollment_no" error={fieldErrors.enrollment_no}>
                <input
                  id="enrollment_no"
                  value={form.enrollment_no}
                  onChange={update('enrollment_no')}
                  className={inputClass}
                  placeholder="PU24BTECH1005"
                  required
                />
              </Field>
              <Field label="Department" htmlFor="department" error={fieldErrors.department}>
                <input
                  id="department"
                  value={form.department}
                  onChange={update('department')}
                  className={inputClass}
                  placeholder="Computer Science"
                />
              </Field>
            </div>

            <Field label="Phone" htmlFor="phone" error={fieldErrors.phone}>
              <input
                id="phone"
                value={form.phone}
                onChange={update('phone')}
                className={inputClass}
                placeholder="+91 98xxx xxxxx"
              />
            </Field>

            <Field label="University email" htmlFor="signup-email" error={fieldErrors.email}>
              <input
                id="signup-email"
                type="email"
                value={form.email}
                onChange={update('email')}
                autoComplete="email"
                className={inputClass}
                placeholder="name@poornima.edu.in"
                required
              />
            </Field>

            <Field label="Password" htmlFor="signup-password" hint="At least 6 characters." error={fieldErrors.password}>
              <div className="relative">
                <input
                  id="signup-password"
                  type={showPass ? 'text' : 'password'}
                  value={form.password}
                  onChange={update('password')}
                  autoComplete="new-password"
                  className={`${inputClass} pr-10`}
                  required
                  minLength={6}
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  aria-label={showPass ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-off hover:text-ink"
                >
                  {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </Field>

            <Button type="submit" disabled={loading} className="w-full py-2.5">
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Creating account
                </>
              ) : (
                <>
                  <UserPlus className="h-4 w-4" /> Create account
                </>
              )}
            </Button>
          </form>

          <p className="mt-5 border-t border-line pt-4 text-center text-xs text-ink-2">
            Already registered?{' '}
            <Link href="/login" className="font-semibold text-ink underline-offset-2 hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
