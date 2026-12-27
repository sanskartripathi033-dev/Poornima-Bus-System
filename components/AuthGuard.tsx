'use client';

import { useEffect, ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { ShieldAlert, UserX } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { logOut } from '@/lib/auth';
import { ROLE_HOME, UserRole } from '@/lib/types';
import LoadingSpinner from './LoadingSpinner';
import { Button } from './ui';

export default function AuthGuard({
  children,
  allow,
}: {
  children: ReactNode;
  allow: UserRole;
}) {
  const { user, profile, loading, profileLoading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace('/login');
      return;
    }
    if (!user.emailVerified) {
      router.replace('/verify-email');
      return;
    }
    if (profileLoading) return;
    if (!profile) return;
    if (!profile.is_active) return;
    if (profile.role !== allow) {
      router.replace(ROLE_HOME[profile.role]);
    }
  }, [allow, loading, profile, profileLoading, router, user]);

  if (loading) return <LoadingSpinner text="Checking session" />;
  if (!user) return <LoadingSpinner text="Redirecting to sign in" />;
  if (!user.emailVerified) return <LoadingSpinner text="Email verification required" />;
  if (profileLoading) return <LoadingSpinner text="Loading profile" />;

  if (!profile) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center px-6 py-24 text-center">
        <ShieldAlert className="mb-4 h-8 w-8 text-bad" />
        <h1 className="text-lg font-bold text-ink">Profile not found</h1>
        <p className="mt-2 text-sm text-ink-2">
          Your sign-in account has no transport profile. Contact the transport office to activate it.
        </p>
        <Button
          className="mt-5"
          variant="secondary"
          onClick={async () => {
            await logOut();
            router.replace('/login');
          }}
        >
          Sign out
        </Button>
      </div>
    );
  }

  if (!profile.is_active) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center px-6 py-24 text-center">
        <UserX className="mb-4 h-8 w-8 text-bad" />
        <h1 className="text-lg font-bold text-ink">Account deactivated</h1>
        <p className="mt-2 text-sm text-ink-2">
          This account is deactivated. Contact the transport office for help.
        </p>
        <Button
          className="mt-5"
          variant="secondary"
          onClick={async () => {
            await logOut();
            router.replace('/login');
          }}
        >
          Sign out
        </Button>
      </div>
    );
  }

  if (profile.role !== allow) return <LoadingSpinner text="Redirecting" />;

  return <>{children}</>;
}
