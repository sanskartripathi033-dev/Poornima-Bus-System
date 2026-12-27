'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bus as BusIcon,
  CheckCircle2,
  Clock,
  Eye,
  Loader2,
  MapPin,
  Navigation,
  Radio,
  ScanLine,
  Square,
  WifiOff,
  XCircle,
} from 'lucide-react';
import AuthGuard from '@/components/AuthGuard';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  InlineNotice,
  SectionHeader,
} from '@/components/ui';
import { ToastView, errorText, useToast } from '@/components/Toast';
import { useAuth } from '@/context/AuthContext';
import {
  addVerificationLog,
  stopSharingLocation,
  subscribeBuses,
  subscribeLiveLocation,
  subscribePassesByBus,
  subscribeRoutes,
  subscribeStops,
  subscribeStudentProfiles,
  upsertLiveLocation,
} from '@/lib/firestore';
import {
  Bus,
  BusPass,
  BusRoute,
  BusStop,
  LiveLocation,
  Profile,
  TripDirection,
  DIRECTION_LABEL,
  VALIDITY_LABEL,
  todayISO,
} from '@/lib/types';
import { formatClock, isStale, relativeTime } from '@/lib/geo';

interface CheckResult {
  pass: BusPass | null;
  student: Profile | null;
  eligible: boolean;
  reasons: string[];
}

function DriverContent() {
  const { profile } = useAuth();
  const { toast, show, clear } = useToast();
  const [buses, setBuses] = useState<Bus[]>([]);
  const [routes, setRoutes] = useState<BusRoute[]>([]);
  const [stops, setStops] = useState<BusStop[]>([]);
  const [liveLocation, setLiveLocation] = useState<LiveLocation | null>(null);
  const [passes, setPasses] = useState<BusPass[]>([]);
  const [studentProfiles, setStudentProfiles] = useState<Profile[]>([]);
  const [now, setNow] = useState(new Date());

  const [direction, setDirection] = useState<TripDirection>('to_campus');
  const [sharing, setSharing] = useState(false);
  const [geoError, setGeoError] = useState('');
  const [syncError, setSyncError] = useState('');
  const [lastSync, setLastSync] = useState<Date | null>(null);
  const [backgroundWarning, setBackgroundWarning] = useState(false);

  const [checkInput, setCheckInput] = useState('');
  const [checking, setChecking] = useState(false);
  const [checkResult, setCheckResult] = useState<CheckResult | null>(null);
  const [checkLogError, setCheckLogError] = useState('');

  const watchIdRef = useRef<number | null>(null);
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSentRef = useRef(0);
  const latestPosRef = useRef<GeolocationPosition | null>(null);
  const sharingRef = useRef(false);
  const directionRef = useRef<TripDirection>('to_campus');

  useEffect(() => {
    const unsubs = [
      subscribeBuses(setBuses),
      subscribeRoutes(setRoutes),
      subscribeStops(setStops),
      subscribeStudentProfiles(setStudentProfiles),
    ];
    const timer = setInterval(() => setNow(new Date()), 5000);
    const onVisibility = () => {
      if (document.hidden && sharingRef.current) {
        setBackgroundWarning(true);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      unsubs.forEach((u) => u());
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  const myBus = useMemo(
    () => buses.find((b) => b.assigned_driver_id === profile?.id) || null,
    [buses, profile?.id]
  );

  const myRoute = useMemo(
    () => (myBus ? routes.find((r) => r.id === myBus.route_id) || null : null),
    [myBus, routes]
  );

  const myStops = useMemo(
    () =>
      myBus
        ? stops
            .filter((s) => s.route_id === myBus.route_id)
            .sort((a, b) => a.sequence_order - b.sequence_order)
        : [],
    [myBus, stops]
  );

  // Subscribe to the assigned bus's live location and passes.
  useEffect(() => {
    if (!myBus) return;
    const u1 = subscribeLiveLocation(myBus.id, setLiveLocation);
    const u2 = subscribePassesByBus(myBus.id, setPasses);
    return () => {
      u1();
      u2();
    };
  }, [myBus]);

  useEffect(() => {
    directionRef.current = direction;
  }, [direction]);

  const sendLatestRef = useRef<(force?: boolean) => Promise<void>>(async () => undefined);

  const sendLatest = useCallback(
    async (force = false) => {
      const pos = latestPosRef.current;
      if (!pos || !myBus || !profile) return;
      const nowMs = Date.now();
      if (!force && nowMs - lastSentRef.current < 2000) return;
      lastSentRef.current = nowMs;
      const speed = pos.coords.speed;
      try {
        await upsertLiveLocation(myBus.id, {
          driver_id: profile.id,
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          speed_kmh: typeof speed === 'number' && speed > 0 ? Number((speed * 3.6).toFixed(1)) : 0,
          heading: typeof pos.coords.heading === 'number' ? Math.round(pos.coords.heading) : 0,
          is_sharing: true,
          trip_direction: directionRef.current,
        });
        setSyncError('');
        setLastSync(new Date());
      } catch {
        setSyncError('Network issue while sending location. Retrying...');
        if (!retryTimerRef.current) {
          retryTimerRef.current = setTimeout(() => {
            retryTimerRef.current = null;
            if (sharingRef.current) void sendLatestRef.current(true);
          }, 5000);
        }
      }
    },
    [myBus, profile]
  );

  useEffect(() => {
    sendLatestRef.current = sendLatest;
  }, [sendLatest]);

  // Push a fresh direction update when the driver changes trip direction while sharing.
  useEffect(() => {
    if (sharing && latestPosRef.current) {
      void sendLatest(true);
    }
  }, [direction, sharing, sendLatest]);

  const clearWatchOnly = useCallback(() => {
    if (watchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    if (retryTimerRef.current) {
      clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
  }, []);

  const stopSharing = useCallback(
    async (endTrip = false) => {
      clearWatchOnly();
      sharingRef.current = false;
      setSharing(false);
      setSyncError('');
      if (myBus && profile) {
        try {
          await stopSharingLocation(myBus.id, profile.id, directionRef.current);
          setLastSync(new Date());
          show(endTrip ? 'Trip ended. Live location sharing is off.' : 'Live location sharing stopped.');
        } catch (err) {
          show(errorText(err), 'bad');
        }
      }
      if (endTrip) {
        latestPosRef.current = null;
      }
    },
    [clearWatchOnly, myBus, profile, show]
  );

  const startSharing = () => {
    if (!myBus || !profile) return;
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      setGeoError('This browser does not support location sharing.');
      return;
    }
    setGeoError('');
    setSyncError('');
    setBackgroundWarning(false);
    sharingRef.current = true;
    setSharing(true);
    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        latestPosRef.current = pos;
        void sendLatest();
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          setGeoError(
            'Location permission denied. Allow location access for this site in browser settings, then press Share again.'
          );
          clearWatchOnly();
          sharingRef.current = false;
          setSharing(false);
          void stopSharingLocation(myBus.id, profile.id, directionRef.current).catch(() => undefined);
        } else if (err.code === err.POSITION_UNAVAILABLE) {
          setGeoError('GPS position unavailable. Move to an open area. The app keeps trying.');
        } else {
          setGeoError('Location request timed out. Waiting for a GPS fix...');
        }
      },
      { enableHighAccuracy: true, maximumAge: 3000, timeout: 15000 }
    );
  };

  // Stop the GPS watcher when the driver leaves the console.
  useEffect(() => {
    const busId = myBus?.id;
    const driverId = profile?.id;
    return () => {
      clearWatchOnly();
      if (sharingRef.current && busId && driverId) {
        sharingRef.current = false;
        void stopSharingLocation(busId, driverId, directionRef.current).catch(() => undefined);
      }
    };
  }, [myBus?.id, profile?.id, clearWatchOnly]);

  const handlePassCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = checkInput.trim().toLowerCase();
    if (!q || !myBus || !profile) return;
    setCheckLogError('');
    setChecking(true);

    const byCode = passes.find((p) => p.pass_code.toLowerCase() === q);
    let pass = byCode || null;
    if (!pass) {
      const student = studentProfiles.find(
        (s) => (s.enrollment_no || '').toLowerCase() === q
      );
      if (student) {
        pass = passes.find((p) => p.student_id === student.id) || null;
      }
    }

    if (!pass) {
      setCheckResult({
        pass: null,
        student: null,
        eligible: false,
        reasons: ['No pass found for this bus. Check the code or send the student to the transport office.'],
      });
      setChecking(false);
      return;
    }

    const student = studentProfiles.find((s) => s.id === pass.student_id) || null;
    const reasons: string[] = [];
    const today = todayISO();
    if (pass.bus_id !== myBus.id) reasons.push('Pass belongs to a different bus.');
    if (pass.validity_status !== 'eligible') {
      reasons.push(`Pass status is ${VALIDITY_LABEL[pass.validity_status].toLowerCase()}.`);
    }
    if (!pass.fee_paid) reasons.push('Fee is not paid.');
    if (today < pass.valid_from) reasons.push(`Pass starts on ${pass.valid_from}.`);
    if (today > pass.valid_until) reasons.push(`Pass ended on ${pass.valid_until}.`);
    const eligible = reasons.length === 0;
    setCheckResult({ pass, student, eligible, reasons });

    try {
      await addVerificationLog({
        pass_id: pass.id,
        checked_by: profile.id,
        result: eligible ? 'eligible' : 'ineligible',
        reason: eligible
          ? 'Boarding pass check: eligible'
          : `Boarding pass check: ${reasons.join(' ')}`,
      });
    } catch (err) {
      setCheckLogError(errorText(err));
    }
    setChecking(false);
  };

  const heartbeatAge = liveLocation?.updated_at ? relativeTime(liveLocation.updated_at, now) : 'No record';
  const isHeartbeatFresh = liveLocation?.is_sharing && !isStale(liveLocation.updated_at, now);

  return (
    <>
      <ToastView toast={toast} onClose={clear} />
      <SectionHeader
        eyebrow="Driver console"
        title="Trip control"
        description="Select the trip direction, share live GPS, and check boarding passes."
        actions={
          liveLocation ? (
            <Badge tone={isHeartbeatFresh ? 'ok' : 'off'}>
              {isHeartbeatFresh ? 'Broadcasting' : 'Not broadcasting'}
            </Badge>
          ) : null
        }
      />

      {!myBus ? (
        <EmptyState
          icon={<BusIcon className="h-7 w-7" />}
          title="No bus assigned to your account"
          description="Ask the transport administrator to assign a bus and route to your driver profile."
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
          {/* Trip control */}
          <div className="space-y-4">
            <Card className="p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-ink text-white">
                    <BusIcon className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="num text-lg font-extrabold leading-tight text-ink">{myBus.bus_number}</p>
                    <p className="num text-[11px] text-ink-2">
                      {myBus.registration_plate} · {myBus.capacity} seats
                    </p>
                    <p className="mt-0.5 text-xs font-medium text-ink-2">
                      {myRoute ? `${myRoute.code} · ${myRoute.name}` : 'No route assigned'}
                    </p>
                  </div>
                </div>
                <Badge tone={myBus.status === 'active' ? 'ok' : 'warn'}>{myBus.status}</Badge>
              </div>

              {/* Direction */}
              <div className="mt-5">
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-2">
                  Trip direction
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {(['to_campus', 'from_campus'] as TripDirection[]).map((dir) => (
                    <button
                      key={dir}
                      type="button"
                      onClick={() => setDirection(dir)}
                      className={`rounded-lg border px-3.5 py-3 text-left transition-colors ${
                        direction === dir
                          ? 'border-ink bg-ink text-white'
                          : 'border-line bg-surface text-ink hover:border-line-strong'
                      }`}
                    >
                      <span className="block text-xs font-bold">{DIRECTION_LABEL[dir]}</span>
                      <span
                        className={`mt-0.5 block text-[11px] ${
                          direction === dir ? 'text-white/70' : 'text-off'
                        }`}
                      >
                        {dir === 'to_campus' ? 'Morning pick-up run' : 'Evening drop run'}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {geoError && (
                <div className="mt-4">
                  <InlineNotice tone="bad" title="Location issue">
                    {geoError}
                  </InlineNotice>
                </div>
              )}

              {syncError && (
                <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-warn/30 bg-warn/5 px-3.5 py-3 text-sm text-warn">
                  <WifiOff className="mt-0.5 h-4 w-4 flex-shrink-0" />
                  {syncError}
                </div>
              )}

              {backgroundWarning && sharing && (
                <div className="mt-4 flex items-start justify-between gap-2 rounded-lg border border-warn/30 bg-warn/5 px-3.5 py-3 text-sm text-ink">
                  <span className="flex items-start gap-2">
                    <Eye className="mt-0.5 h-4 w-4 flex-shrink-0 text-warn" />
                    This tab went to the background. Mobile browsers may pause GPS. Keep this screen visible while sharing.
                  </span>
                  <button
                    type="button"
                    onClick={() => setBackgroundWarning(false)}
                    className="text-[11px] font-semibold text-warn hover:underline"
                  >
                    Dismiss
                  </button>
                </div>
              )}

              {/* Sharing controls */}
              <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-line pt-5">
                {!sharing ? (
                  <Button onClick={startSharing} className="min-w-[190px]">
                    <Radio className="h-4 w-4" /> Share live location
                  </Button>
                ) : (
                  <Button onClick={() => void stopSharing(false)} variant="secondary" className="min-w-[190px]">
                    <Square className="h-3.5 w-3.5" /> Stop sharing
                  </Button>
                )}
                <Button
                  onClick={() => void stopSharing(true)}
                  variant="danger"
                  disabled={!sharing && !liveLocation?.is_sharing}
                >
                  <Square className="h-3.5 w-3.5" /> End trip
                </Button>
                <p className="num ml-auto flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.1em] text-off">
                  {sharing ? (
                    <>
                      <span className="live-dot h-1.5 w-1.5 rounded-full bg-ok" /> GPS active
                    </>
                  ) : (
                    <>
                      <span className="h-1.5 w-1.5 rounded-full bg-off" /> GPS idle
                    </>
                  )}
                </p>
              </div>

              <div className="mt-4 grid gap-2 rounded-lg border border-line bg-canvas px-4 py-3 text-xs sm:grid-cols-3">
                <div>
                  <p className="num text-[9px] font-bold uppercase tracking-[0.12em] text-off">This device</p>
                  <p className="mt-0.5 font-medium text-ink">
                    {sharing ? 'Sharing live location' : 'Not sharing'}
                  </p>
                </div>
                <div>
                  <p className="num text-[9px] font-bold uppercase tracking-[0.12em] text-off">Last upload</p>
                  <p className="num mt-0.5 font-medium text-ink">
                    {lastSync ? formatClock(lastSync) : '—'}
                  </p>
                </div>
                <div>
                  <p className="num text-[9px] font-bold uppercase tracking-[0.12em] text-off">Last heartbeat</p>
                  <p className="num mt-0.5 font-medium text-ink">{heartbeatAge}</p>
                </div>
              </div>

              <p className="mt-3 flex items-start gap-1.5 text-[11px] leading-relaxed text-off">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 flex-shrink-0" />
                Keep this tab open while sharing. On phones, location needs HTTPS or localhost. Press End trip to set the bus offline cleanly.
              </p>
            </Card>

            {/* Route stops */}
            <Card>
              <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
                <div>
                  <p className="num text-[10px] font-bold uppercase tracking-[0.12em] text-off">
                    Assigned route
                  </p>
                  <h2 className="text-sm font-bold text-ink">
                    {myRoute ? `${myRoute.code} · ${myRoute.name}` : 'No route'}
                  </h2>
                </div>
                <Badge tone="neutral">{myStops.length} stops</Badge>
              </div>
              {myStops.length === 0 ? (
                <div className="p-5">
                  <EmptyState
                    icon={<MapPin className="h-5 w-5" />}
                    title="No stops on this route"
                    description="Ask the transport office to add ordered stops."
                  />
                </div>
              ) : (
                <ol className="divide-y divide-line">
                  {myStops.map((stop, index) => (
                    <li key={stop.id} className="flex items-center gap-3 px-5 py-3">
                      <span className="num flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full border border-line bg-canvas text-[11px] font-bold text-ink">
                        {index + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-ink">
                          {stop.name}
                          {index === 0 && (
                            <span className="ml-2 text-[10px] font-bold uppercase tracking-wider text-ok">
                              Start
                            </span>
                          )}
                          {index === myStops.length - 1 && myStops.length > 1 && (
                            <span className="ml-2 text-[10px] font-bold uppercase tracking-wider text-off">
                              Campus
                            </span>
                          )}
                        </p>
                        <p className="num text-[11px] text-off">
                          {stop.latitude.toFixed(4)}, {stop.longitude.toFixed(4)}
                        </p>
                      </div>
                      <span className="num flex items-center gap-1 rounded border border-line bg-canvas px-2 py-1 text-xs font-bold text-ink">
                        <Clock className="h-3 w-3 text-off" /> {stop.scheduled_time}
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </Card>
          </div>

          {/* Passenger pass check */}
          <div id="pass-check" className="space-y-4">
            <Card className="p-5">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-canvas text-ink">
                  <ScanLine className="h-4 w-4" />
                </span>
                <div>
                  <p className="num text-[10px] font-bold uppercase tracking-[0.12em] text-off">
                    Boarding
                  </p>
                  <h2 className="text-sm font-bold text-ink">Passenger pass check</h2>
                </div>
              </div>
              <p className="mt-2 text-xs text-ink-2">
                Scan the student QR (it contains the pass code) or type the pass code / enrollment number.
                The check is logged with your name.
              </p>

              <form onSubmit={handlePassCheck} className="mt-4 space-y-3">
                <Field label={`Check for bus ${myBus.bus_number}`} htmlFor="pass-check-input">
                  <Input
                    id="pass-check-input"
                    value={checkInput}
                    onChange={(e) => setCheckInput(e.target.value)}
                    placeholder="PU-2026-1001 or PU22BTECH1001"
                    className="num"
                    autoComplete="off"
                    autoFocus
                  />
                </Field>
                <Button type="submit" disabled={checking || !checkInput.trim()} className="w-full">
                  {checking ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" /> Checking
                    </>
                  ) : (
                    <>
                      <Navigation className="h-4 w-4" /> Check eligibility
                    </>
                  )}
                </Button>
              </form>

              {checkLogError && (
                <p className="mt-3 text-xs font-medium text-bad">{checkLogError}</p>
              )}
            </Card>

            {checkResult && (
              <Card
                className={`p-5 ${
                  checkResult.eligible ? 'border-ok/40' : 'border-bad/40'
                }`}
              >
                <div className="flex items-start gap-3">
                  {checkResult.eligible ? (
                    <CheckCircle2 className="mt-0.5 h-6 w-6 flex-shrink-0 text-ok" />
                  ) : (
                    <XCircle className="mt-0.5 h-6 w-6 flex-shrink-0 text-bad" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p
                      className={`num text-[10px] font-bold uppercase tracking-[0.12em] ${
                        checkResult.eligible ? 'text-ok' : 'text-bad'
                      }`}
                    >
                      {checkResult.eligible ? 'Eligible for boarding' : 'Not eligible'}
                    </p>
                    {checkResult.pass ? (
                      <>
                        <p className="mt-0.5 text-base font-extrabold text-ink">
                          {checkResult.student?.full_name || 'Student record missing'}
                        </p>
                        <p className="num text-xs text-ink-2">
                          {checkResult.student?.enrollment_no || '—'} · {checkResult.pass.pass_code}
                        </p>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          <Badge
                            tone={
                              checkResult.pass.validity_status === 'eligible' ? 'ok' : 'bad'
                            }
                          >
                            {VALIDITY_LABEL[checkResult.pass.validity_status]}
                          </Badge>
                          <Badge tone={checkResult.pass.fee_paid ? 'ok' : 'warn'}>
                            Fee {checkResult.pass.fee_paid ? 'paid' : 'unpaid'}
                          </Badge>
                          <Badge tone="neutral">
                            {myBus.bus_number}
                          </Badge>
                        </div>
                      </>
                    ) : (
                      <p className="mt-1 text-sm font-semibold text-ink">No matching pass on this bus</p>
                    )}
                    {checkResult.reasons.length > 0 && (
                      <ul className="mt-3 list-disc space-y-1 pl-4 text-xs text-ink-2">
                        {checkResult.reasons.map((reason) => (
                          <li key={reason}>{reason}</li>
                        ))}
                      </ul>
                    )}
                    {checkResult.pass && (
                      <p className="num mt-3 text-[10px] uppercase tracking-[0.1em] text-off">
                        Logged in verification_logs
                      </p>
                    )}
                  </div>
                </div>
              </Card>
            )}
          </div>
        </div>
      )}
    </>
  );
}

export default function DriverPage() {
  return (
    <AuthGuard allow="driver">
      <DriverContent />
    </AuthGuard>
  );
}
