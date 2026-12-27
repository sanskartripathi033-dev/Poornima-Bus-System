'use client';

import { ReactNode, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Bus,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  KeyRound,
  LayoutDashboard,
  LogOut,
  MapPinned,
  Menu,
  Navigation,
  QrCode,
  Route as RouteIcon,
  ScanLine,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { logOut } from '@/lib/auth';
import { UserRole } from '@/lib/types';
import { cn } from './ui';

interface NavItem {
  href: string;
  label: string;
  icon: React.ElementType;
  exact?: boolean;
}

interface NavSection {
  section: string;
  items: NavItem[];
}

const NAV: Record<UserRole, NavSection[]> = {
  admin: [
    {
      section: 'Operations',
      items: [
        { href: '/admin', label: 'Overview', icon: LayoutDashboard, exact: true },
        { href: '/admin/live', label: 'Live Fleet', icon: MapPinned },
        { href: '/admin/dispatch', label: 'Daily Dispatch', icon: CalendarClock },
      ],
    },
    {
      section: 'Records',
      items: [
        { href: '/admin/fleet', label: 'Fleet & Drivers', icon: Bus },
        { href: '/admin/routes', label: 'Routes & Stops', icon: RouteIcon },
        { href: '/admin/people', label: 'People & Passes', icon: Users },
        { href: '/admin/staff', label: 'Staff Access', icon: KeyRound },
      ],
    },
    {
      section: 'Verification',
      items: [
        { href: '/admin/verify', label: 'Pass Verification', icon: ShieldCheck },
      ],
    },
  ],
  driver: [
    {
      section: 'Driver console',
      items: [
        { href: '/driver', label: 'Trip Control', icon: Navigation, exact: true },
        { href: '/driver#pass-check', label: 'Passenger Pass Check', icon: ScanLine },
      ],
    },
  ],
  student: [
    {
      section: 'Student transit',
      items: [
        { href: '/student', label: 'Today’s Briefing', icon: LayoutDashboard, exact: true },
        { href: '/student#tracker', label: 'Live Route Tracker', icon: MapPinned },
        { href: '/student#pass', label: 'Digital Identity Card', icon: QrCode },
      ],
    },
  ],
};

const ROLE_LABEL: Record<UserRole, string> = {
  admin: 'Administrator',
  driver: 'Driver',
  student: 'Student',
};

function isBarePage(pathname: string) {
  return (
    pathname === '/' ||
    pathname === '/login' ||
    pathname === '/signup' ||
    pathname === '/verify-email'
  );
}

function SidebarContent({
  collapsed,
  onNavigate,
  pathname,
}: {
  collapsed: boolean;
  onNavigate?: () => void;
  pathname: string;
}) {
  const { user, profile } = useAuth();
  const router = useRouter();
  const role = profile?.role;
  const nav = role ? NAV[role] : null;
  const initials = (profile?.full_name || user?.email || 'PU')
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <div className="flex h-full flex-col">
      <Link
        href={role ? NAV[role][0].items[0].href : '/'}
        onClick={onNavigate}
        className={cn(
          'flex items-center gap-2.5 border-b border-line px-4 py-4',
          collapsed && 'justify-center px-2'
        )}
      >
        <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-ink text-white">
          <Bus className="h-4 w-4" />
        </span>
        {!collapsed && (
          <span className="min-w-0">
            <span className="block text-sm font-extrabold leading-tight tracking-tight text-ink">PU DigiBus</span>
            <span className="num block text-[9px] uppercase tracking-[0.12em] text-off">Poornima University</span>
          </span>
        )}
      </Link>

      <nav className="flex-1 overflow-y-auto px-2 py-4">
        {nav && (
          <div className={cn('space-y-5', collapsed && 'space-y-2')}>
            {nav.map(({ section, items }) => (
              <div key={section}>
                {!collapsed && (
                  <p className="num mb-2 px-2 text-[9px] font-bold uppercase tracking-[0.16em] text-off">
                    {section}
                  </p>
                )}
                <ul className="space-y-0.5">
                  {items.map(({ href, label, icon: Icon, exact }) => {
                    const active = exact ? pathname === href : pathname.startsWith(href);
                    return (
                      <li key={href}>
                        <Link
                          href={href}
                          onClick={onNavigate}
                          title={collapsed ? label : undefined}
                          className={cn(
                            'flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors',
                            active
                              ? 'bg-ink text-white'
                              : 'text-ink-2 hover:bg-canvas hover:text-ink',
                            collapsed && 'justify-center px-2'
                          )}
                        >
                          <Icon className="h-4 w-4 flex-shrink-0" />
                          {!collapsed && <span className="truncate">{label}</span>}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        )}
      </nav>

      <div className="border-t border-line p-3">
        {user ? (
          <div className={cn('flex items-center gap-2.5', collapsed && 'flex-col')}>
            <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full border border-line bg-canvas text-[10px] font-bold text-ink">
              {initials}
            </span>
            {!collapsed && (
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-ink">{profile?.full_name || 'Account'}</p>
                <p className="num truncate text-[9px] uppercase tracking-wider text-off">
                  {role ? ROLE_LABEL[role] : 'Loading'}
                </p>
              </div>
            )}
            <button
              type="button"
              aria-label="Sign out"
              title="Sign out"
              onClick={async () => {
                await logOut();
                router.replace('/login');
              }}
              className="rounded-md p-1.5 text-off transition-colors hover:bg-canvas hover:text-bad"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <Link href="/login" className="text-xs font-semibold text-ink">
            Sign in
          </Link>
        )}
      </div>
    </div>
  );
}

function RoleSwitch() {
  const { profile } = useAuth();
  const [busy, setBusy] = useState(false);
  const current = profile?.role ?? 'student';

  return (
    <label className="flex items-center gap-1.5">
      <span className="hidden text-[10px] font-bold uppercase tracking-[0.1em] text-off xl:inline">
        Switch role
      </span>
      <select
        aria-label="Switch role"
        title="Switch role"
        value={current}
        disabled={busy}
        onChange={async (e) => {
          const next = e.target.value as UserRole;
          if (next === current || busy) return;
          setBusy(true);
          await logOut();
          window.location.replace(`/login?role=${next}`);
        }}
        className="rounded-md border border-line bg-surface px-2 py-1.5 text-xs font-semibold text-ink outline-none transition-colors hover:border-line-strong focus:border-ink disabled:opacity-60"
      >
        <option value="student">Student</option>
        <option value="driver">Driver</option>
        <option value="admin">Admin</option>
      </select>
    </label>
  );
}

function Topbar({ onOpenMobile }: { onOpenMobile: () => void }) {
  const pathname = usePathname();
  const { profile } = useAuth();
  const [online, setOnline] = useState<boolean>(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine
  );
  const [now, setNow] = useState<Date | null>(() =>
    typeof window === 'undefined' ? null : new Date()
  );

  useEffect(() => {
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      clearInterval(timer);
    };
  }, []);

  const contextLabel = useMemo(() => {
    if (pathname === '/admin') return 'Overview';
    const all = Object.values(NAV).flatMap((sections) => sections.flatMap((s) => s.items));
    const match = all.find((i) => (i.exact ? pathname === i.href : pathname.startsWith(i.href)));
    return match?.label || 'Operations';
  }, [pathname]);

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-line bg-surface/95 px-4 backdrop-blur sm:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          aria-label="Open navigation"
          onClick={onOpenMobile}
          className="rounded-md border border-line p-1.5 text-ink-2 lg:hidden"
        >
          <Menu className="h-4 w-4" />
        </button>
        <div className="min-w-0">
          <p className="num text-[9px] font-bold uppercase tracking-[0.16em] text-off">
            Poornima University · Transport Ops
          </p>
          <p className="truncate text-sm font-semibold text-ink">
            {contextLabel}
            {profile ? <span className="hidden text-ink-2 sm:inline"> · {ROLE_LABEL[profile.role]} console</span> : null}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <RoleSwitch />
        <div className="hidden items-center gap-2 rounded-md border border-line bg-canvas px-2.5 py-1.5 sm:flex">
          <span
            className={cn(
              'h-1.5 w-1.5 rounded-full',
              online ? 'live-dot bg-ok' : 'bg-off'
            )}
          />
          <span className="num text-[10px] font-bold uppercase tracking-[0.1em] text-ink-2">
            {online ? 'Live sync' : 'Offline'}
          </span>
        </div>
        <span className="num hidden text-xs font-semibold tabular-nums text-ink-2 md:inline">
          {now
            ? now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })
            : '--:--:--'}
        </span>
      </div>
    </header>
  );
}

export default function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { user } = useAuth();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  if (isBarePage(pathname)) {
    return <>{children}</>;
  }

  if (!user) {
    return <main className="min-h-dvh">{children}</main>;
  }

  return (
    <div className="min-h-dvh lg:flex">
      {/* Desktop rail */}
      <aside
        className={cn(
          'sticky top-0 hidden h-dvh flex-shrink-0 border-r border-line bg-surface lg:flex lg:flex-col',
          collapsed ? 'w-[68px]' : 'w-[240px]'
        )}
      >
        <div className="flex-1 overflow-hidden">
          <SidebarContent collapsed={collapsed} pathname={pathname} />
        </div>
        <button
          type="button"
          onClick={() => setCollapsed((v) => !v)}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="flex items-center justify-center border-t border-line py-2 text-off transition-colors hover:bg-canvas hover:text-ink"
        >
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </button>
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="absolute inset-0 bg-ink/40"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="absolute left-0 top-0 h-full w-[260px] border-r border-line bg-surface shadow-xl">
            <button
              type="button"
              aria-label="Close navigation"
              onClick={() => setMobileOpen(false)}
              className="absolute right-2 top-3 rounded-md p-1.5 text-off hover:bg-canvas hover:text-ink"
            >
              <X className="h-4 w-4" />
            </button>
            <SidebarContent
              collapsed={false}
              pathname={pathname}
              onNavigate={() => setMobileOpen(false)}
            />
          </aside>
        </div>
      )}

      <div className="min-w-0 flex-1">
        <Topbar onOpenMobile={() => setMobileOpen(true)} />
        <main className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
