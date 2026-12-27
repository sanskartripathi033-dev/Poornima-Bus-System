'use client';

import { ReactNode, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { ROLE_HOME } from '@/lib/types';
import LoadingSpinner from './LoadingSpinner';

// Public pages (landing, login, signup) render only for signed-out visitors.
// A signed-in user goes straight to their role console.
export default function PublicOnly({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { user, profile, loading, profileLoading } = useAuth();

  useEffect(() => {
    if (loading) return;
    if (!user) return;
    if (!user.emailVerified) {
      router.replace('/verify-email');
      return;
    }
    if (profileLoading) return;
    if (profile && profile.is_active !== false) {
      router.replace(ROLE_HOME[profile.role]);
      return;
    }
    // Signed in but no usable profile: send back to sign in.
    router.replace('/login');
  }, [loading, profile, profileLoading, router, user]);

  if (loading) return <LoadingSpinner text="Checking session" />;
  if (user) {
    // Never show the landing page to a signed-in visitor.
    if (!user.emailVerified) return <LoadingSpinner text="Email verification required" />;
    if (profileLoading) return <LoadingSpinner text="Loading profile" />;
    if (profile && profile.is_active !== false) {
      return <LoadingSpinner text="Opening your console" />;
    }
    return <LoadingSpinner text="Opening sign in" />;
  }
  return <>{children}</>;
}
