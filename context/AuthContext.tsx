'use client';

import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { User } from 'firebase/auth';
import { onAuthChange } from '@/lib/auth';
import {
  getAuthorizedStaff,
  createProfileDoc,
  subscribeProfile,
  updateProfileRole,
  AuthorizedStaff,
} from '@/lib/firestore';
import { Profile, ROLE_HOME, UserRole } from '@/lib/types';

interface AuthContextType {
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  profileLoading: boolean;
  role: UserRole | null;
  isAdmin: boolean;
  isDriver: boolean;
  isStudent: boolean;
  homePath: string;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  profile: null,
  loading: true,
  profileLoading: true,
  role: null,
  isAdmin: false,
  isDriver: false,
  isStudent: false,
  homePath: '/login',
});

// Applies the Firebase authorized_staff allowlist to the user's profile.
// - Active staff entry: profile role becomes admin or driver.
// - Entry removed or disabled: staff users fall back to the student role.
// - Verified staff with no profile: create the staff profile.
async function resolveProfileForAuth(user: User, profile: Profile | null): Promise<Profile | null> {
  if (!user.emailVerified || !user.email) return profile;

  const email = user.email.toLowerCase();
  let staff: AuthorizedStaff | null = null;
  try {
    staff = await getAuthorizedStaff(email);
  } catch {
    // Rules may reject the read on a stale token. Keep the current profile.
    return profile;
  }
  const activeStaff = staff && staff.is_active ? staff : null;

  if (!profile) {
    if (!activeStaff) return null;
    const newProfile = {
      full_name: user.displayName || activeStaff.name || 'Staff Member',
      email,
      role: activeStaff.role as UserRole,
      enrollment_no: null,
      department: null,
      phone: null,
      avatar_url: user.photoURL || null,
      is_active: true,
    };
    try {
      await createProfileDoc(user.uid, newProfile);
      return { id: user.uid, ...newProfile, created_at: new Date() };
    } catch (error) {
      console.error('Could not create staff profile:', error);
      return null;
    }
  }

  const targetRole: UserRole = activeStaff
    ? activeStaff.role
    : profile.role === 'admin' || profile.role === 'driver'
      ? 'student'
      : profile.role;

  if (targetRole !== profile.role) {
    try {
      await updateProfileRole(profile.id, targetRole);
      return { ...profile, role: targetRole };
    } catch (error) {
      console.error('Could not sync profile role:', error);
      return profile;
    }
  }
  return profile;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [profileLoading, setProfileLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    let activeSession = 0;
    let profileUnsub: (() => void) | undefined;

    const authUnsub = onAuthChange((firebaseUser: User | null) => {
      const session = ++activeSession;
      setUser(firebaseUser);
      setLoading(false);

      if (profileUnsub) {
        profileUnsub();
        profileUnsub = undefined;
      }

      if (firebaseUser) {
        setProfileLoading(true);
        profileUnsub = subscribeProfile(firebaseUser.uid, (p) => {
          void (async () => {
            let resolved = p;
            try {
              resolved = await resolveProfileForAuth(firebaseUser, p);
            } catch (error) {
              console.error('Profile role check failed:', error);
            }
            if (cancelled || activeSession !== session) return;
            setProfile(resolved);
            setProfileLoading(false);
          })();
        });
      } else {
        setProfile(null);
        setProfileLoading(false);
      }
    });

    return () => {
      cancelled = true;
      activeSession++;
      authUnsub();
      if (profileUnsub) profileUnsub();
    };
  }, []);

  const role = profile?.role ?? null;
  const activeProfile = profile && profile.is_active !== false ? profile : null;
  const activeRole = activeProfile?.role ?? null;

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        loading,
        profileLoading,
        role,
        isAdmin: activeRole === 'admin',
        isDriver: activeRole === 'driver',
        isStudent: activeRole === 'student',
        homePath: activeRole ? ROLE_HOME[activeRole] : '/login',
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
