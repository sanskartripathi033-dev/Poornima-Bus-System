'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Bus,
  CalendarClock,
  CheckCircle2,
  MapPinned,
  Radio,
  Route as RouteIcon,
  ShieldCheck,
  Users,
} from 'lucide-react';
import AuthGuard from '@/components/AuthGuard';
import { Badge, Button, Card, EmptyState, SectionHeader } from '@/components/ui';
import {
  subscribeAllVerificationLogs,
  subscribeBuses,
  subscribeDispatchesForDate,
  subscribeLiveLocations,
  subscribeProfiles,
  subscribeRoutes,
  subscribeAllPasses,
} from '@/lib/firestore';
import {
  Bus as BusType,
  BusPass,
  BusRoute,
  DailyDispatch,
  LiveLocation,
  Profile,
  VerificationLog,
  DIRECTION_SHORT,
  todayISO,
} from '@/lib/types';
import { isStale, formatClock, relativeTime } from '@/lib/geo';

function StatCard({
  label,
  value,
  sub,
  icon,
}: {
  label: string;
  value: string | number;
  sub?: string;
  icon: React.ReactNode;
}) {
  return (
    <Card className="p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="num text-[10px] font-bold uppercase tracking-[0.12em] text-off">{label}</p>
          <p className="num mt-2 text-2xl font-extrabold tracking-tight text-ink">{value}</p>
          {sub && <p className="mt-0.5 text-[11px] text-ink-2">{sub}</p>}
        </div>
        <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-canvas text-ink-2">
          {icon}
        </span>
      </div>
    </Card>
  );
}

function OverviewContent() {
  const today = todayISO();
  const [buses, setBuses] = useState<BusType[]>([]);
  const [routes, setRoutes] = useState<BusRoute[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [passes, setPasses] = useState<BusPass[]>([]);
  const [locations, setLocations] = useState<LiveLocation[]>([]);
  const [dispatches, setDispatches] = useState<DailyDispatch[]>([]);
  const [logs, setLogs] = useState<VerificationLog[]>([]);
  const [now, setNow] = useState<Date>(new Date());

  useEffect(() => {
    const unsubs = [
      subscribeBuses(setBuses),
      subscribeRoutes(setRoutes),
      subscribeProfiles(setProfiles),
      subscribeAllPasses(setPasses),
      subscribeLiveLocations(setLocations),
      subscribeDispatchesForDate(today, setDispatches),
      subscribeAllVerificationLogs(setLogs),
    ];
    const timer = setInterval(() => setNow(new Date()), 10_000);
    return () => {
      unsubs.forEach((u) => u());
      clearInterval(timer);
    };
  }, [today]);

  const stats = useMemo(() => {
    const activeBuses = buses.filter((b) => b.status === 'active').length;
    const students = profiles.filter((p) => p.role === 'student' && p.is_active).length;
    const eligible = passes.filter((p) => p.validity_status === 'eligible').length;
    const live = locations.filter((l) => l.is_sharing && !isStale(l.updated_at, now)).length;
    return { activeBuses, students, eligible, live };
  }, [buses, profiles, passes, locations, now]);

  const profileName = (id: string | null) => profiles.find((p) => p.id === id)?.full_name || 'System';
  const passById = (id: string) => passes.find((p) => p.id === id);

  const sortedLogs = useMemo(
    () =>
      logs
        .slice()
        .sort((a, b) => (b.checked_at?.getTime() || 0) - (a.checked_at?.getTime() || 0))
        .slice(0, 6),
    [logs]
  );

  const dispatchGroups = useMemo(() => {
    return routes
      .map((route) => ({
        route,
        items: dispatches.filter((d) => d.route_id === route.id),
      }))
      .filter((g) => g.items.length > 0);
  }, [routes, dispatches]);

  return (
    <>
      <SectionHeader
        eyebrow={`Ops date · ${today}`}
        title="Transport overview"
        description="Live fleet, pass eligibility and today's dispatch at a glance."
        actions={
          <>
            <Link href="/admin/dispatch">
              <Button variant="secondary" size="sm">
                <CalendarClock className="h-4 w-4" /> Dispatch board
              </Button>
            </Link>
            <Link href="/admin/live">
              <Button size="sm">
                <MapPinned className="h-4 w-4" /> Live fleet
              </Button>
            </Link>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Active buses"
          value={`${stats.activeBuses}/${buses.length}`}
          sub={`${stats.live} sharing GPS now`}
          icon={<Bus className="h-4 w-4" />}
        />
        <StatCard
          label="Routes"
          value={routes.length}
          sub={`${routes.filter((r) => r.shift === 'both').length} flexible shift`}
          icon={<RouteIcon className="h-4 w-4" />}
        />
        <StatCard
          label="Active students"
          value={stats.students}
          sub={`${stats.eligible} eligible pass${stats.eligible === 1 ? '' : 'es'}`}
          icon={<Users className="h-4 w-4" />}
        />
        <StatCard
          label="Live trips"
          value={stats.live}
          sub={`${locations.length} GPS record${locations.length === 1 ? '' : 's'}`}
          icon={<Radio className="h-4 w-4" />}
        />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
            <div>
              <p className="num text-[10px] font-bold uppercase tracking-[0.12em] text-off">Daily dispatch</p>
              <h2 className="text-sm font-bold text-ink">Today&apos;s bus assignments</h2>
            </div>
            <Link
              href="/admin/dispatch"
              className="inline-flex items-center gap-1 text-xs font-semibold text-ink-2 hover:text-ink"
            >
              Manage <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {dispatchGroups.length === 0 ? (
            <div className="p-5">
              <EmptyState
                icon={<CalendarClock className="h-6 w-6" />}
                title="No dispatch published for today"
                description="Assign the morning pick-up and evening drop buses from the Daily Dispatch board."
              />
            </div>
          ) : (
            <ul className="divide-y divide-line">
              {dispatchGroups.map(({ route, items }) => (
                <li key={route.id} className="px-5 py-3.5">
                  <div className="mb-2 flex items-center gap-2">
                    <span className="num rounded border border-line bg-canvas px-1.5 py-0.5 text-[10px] font-bold text-ink">
                      {route.code}
                    </span>
                    <span className="text-sm font-semibold text-ink">{route.name}</span>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {items.map((item) => {
                      const bus = buses.find((b) => b.id === item.bus_id);
                      const live = locations.find((l) => l.bus_id === item.bus_id);
                      const active = live?.is_sharing && !isStale(live.updated_at, now);
                      return (
                        <div
                          key={item.id}
                          className="rounded-lg border border-line bg-canvas px-3 py-2.5"
                        >
                          <p className="num text-[9px] font-bold uppercase tracking-[0.1em] text-off">
                            {DIRECTION_SHORT[item.direction]}
                          </p>
                          <div className="mt-1 flex items-center gap-2">
                            <span className="num text-sm font-extrabold text-ink">
                              {bus?.bus_number || 'Unassigned'}
                            </span>
                            <Badge tone={active ? 'ok' : 'off'}>
                              {active ? 'Live' : 'Offline'}
                            </Badge>
                          </div>
                          {item.note && <p className="mt-1 text-[11px] text-ink-2">{item.note}</p>}
                        </div>
                      );
                    })}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
            <div>
              <p className="num text-[10px] font-bold uppercase tracking-[0.12em] text-off">Audit trail</p>
              <h2 className="text-sm font-bold text-ink">Recent pass checks</h2>
            </div>
            <Link
              href="/admin/verify"
              className="inline-flex items-center gap-1 text-xs font-semibold text-ink-2 hover:text-ink"
            >
              Verify <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {sortedLogs.length === 0 ? (
            <div className="p-5">
              <EmptyState
                icon={<ShieldCheck className="h-6 w-6" />}
                title="No checks logged"
                description="Eligibility decisions appear here."
              />
            </div>
          ) : (
            <ul className="divide-y divide-line">
              {sortedLogs.map((log) => {
                const pass = passById(log.pass_id);
                const student = profiles.find((p) => p.id === pass?.student_id);
                return (
                  <li key={log.id} className="px-5 py-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-semibold text-ink">
                        {student?.full_name || 'Unknown student'}
                      </span>
                      <Badge tone={log.result === 'eligible' ? 'ok' : 'bad'}>{log.result}</Badge>
                    </div>
                    <p className="mt-1 line-clamp-2 text-[11px] text-ink-2">{log.reason}</p>
                    <p className="num mt-1.5 text-[10px] text-off">
                      {profileName(log.checked_by)} · {log.checked_at ? `${formatClock(log.checked_at)} · ${relativeTime(log.checked_at, now)}` : '--'}
                    </p>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>

      <div className="mt-6 flex items-center gap-2 rounded-lg border border-line bg-surface px-4 py-3 text-xs text-ink-2">
        <CheckCircle2 className="h-4 w-4 flex-shrink-0 text-ok" />
        Data is synced live from Firestore. Changes made by the admin, drivers or students appear without a page reload.
      </div>
    </>
  );
}

export default function AdminOverviewPage() {
  return (
    <AuthGuard allow="admin">
      <OverviewContent />
    </AuthGuard>
  );
}
