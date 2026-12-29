'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Bus as BusIcon,
  CalendarClock,
  Clock,
  MapPin,
  Megaphone,
  Navigation,
  Radio,
  WifiOff,
} from 'lucide-react';
import AuthGuard from '@/components/AuthGuard';
import RouteMap, { MapMarker } from '@/components/RouteMap';
import DigitalPassCard from '@/components/DigitalPassCard';
import BroadcastPopup from '@/components/BroadcastPopup';
import {
  Badge,
  Card,
  EmptyState,
  InlineNotice,
  SectionHeader,
} from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import {
  subscribeAnnouncementsForDate,
  subscribeBuses,
  subscribeDispatchesForDate,
  subscribeLiveLocations,
  subscribePassesByStudent,
  subscribeRoutes,
  subscribeStops,
} from '@/lib/firestore';
import {
  Bus,
  BusPass,
  BusRoute,
  BusStop,
  DailyAnnouncement,
  DailyDispatch,
  LiveLocation,
  TripDirection,
  VALIDITY_LABEL,
  todayISO,
} from '@/lib/types';
import { CAMPUS } from '@/lib/constants';
import {
  estimateEta,
  formatClock,
  formatKm,
  isStale,
  relativeTime,
  routeDistanceKm,
} from '@/lib/geo';

function StudentContent() {
  const { profile } = useAuth();
  const today = todayISO();
  const [passes, setPasses] = useState<BusPass[]>([]);
  const [buses, setBuses] = useState<Bus[]>([]);
  const [routes, setRoutes] = useState<BusRoute[]>([]);
  const [stops, setStops] = useState<BusStop[]>([]);
  const [dispatches, setDispatches] = useState<DailyDispatch[]>([]);
  const [announcements, setAnnouncements] = useState<DailyAnnouncement[]>([]);
  const [locations, setLocations] = useState<LiveLocation[]>([]);
  const [direction, setDirection] = useState<TripDirection>('to_campus');
  const [now, setNow] = useState(new Date());
  const [popupAnnouncement, setPopupAnnouncement] = useState<DailyAnnouncement | null>(null);
  const seenAnnouncementsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!profile) return;
    const unsubs = [
      subscribePassesByStudent(profile.id, setPasses),
      subscribeBuses(setBuses),
      subscribeRoutes(setRoutes),
      subscribeStops(setStops),
      subscribeDispatchesForDate(today, setDispatches),
      subscribeAnnouncementsForDate(today, setAnnouncements),
      subscribeLiveLocations(setLocations),
    ];
    const timer = setInterval(() => setNow(new Date()), 5000);
    return () => {
      unsubs.forEach((u) => u());
      clearInterval(timer);
    };
  }, [profile, today]);

  const myPass = passes[0] || null;
  const myRouteId = myPass?.route_id || '';
  const myRoute = routes.find((r) => r.id === myRouteId) || null;
  const myAssignedBus = buses.find((b) => b.id === myPass?.bus_id) || null;
  const myPickupStop = stops.find((s) => s.id === myPass?.pickup_stop_id) || null;

  // Today's dispatch for the student's route.
  const toCampusDispatch = dispatches.find(
    (d) => d.direction === 'to_campus' && d.route_id === myRouteId
  ) || null;
  const fromCampusDispatch = dispatches.find(
    (d) => d.direction === 'from_campus' && d.route_id === myRouteId
  ) || null;

  const stopTimeFor = (routeId: string, edge: 'first' | 'last') => {
    const list = stops
      .filter((s) => s.route_id === routeId)
      .sort((a, b) => a.sequence_order - b.sequence_order);
    if (list.length === 0) return '—';
    return edge === 'first' ? list[0].scheduled_time : list[list.length - 1].scheduled_time;
  };

  const briefing = useMemo(() => {
    const build = (dispatch: DailyDispatch | null) => {
      const bus = dispatch
        ? buses.find((b) => b.id === dispatch.bus_id) || null
        : myAssignedBus;
      const routeId = bus?.route_id || myRouteId;
      const route = routes.find((r) => r.id === routeId) || myRoute;
      return {
        dispatch,
        bus,
        route,
        substituted: Boolean(dispatch && myPass && dispatch.bus_id !== myPass.bus_id),
      };
    };
    return {
      toCampus: build(toCampusDispatch),
      fromCampus: build(fromCampusDispatch),
    };
  }, [toCampusDispatch, fromCampusDispatch, buses, routes, myAssignedBus, myRoute, myRouteId, myPass]);

  // Tracker data for the selected direction.
  const trackedDispatch = direction === 'to_campus' ? toCampusDispatch : fromCampusDispatch;
  const trackedBus =
    (trackedDispatch ? buses.find((b) => b.id === trackedDispatch.bus_id) : null) || myAssignedBus;
  const trackedRouteId = trackedBus?.route_id || myRouteId;
  const trackedRoute = routes.find((r) => r.id === trackedRouteId) || myRoute;
  const trackedStops = useMemo(
    () =>
      stops
        .filter((s) => s.route_id === trackedRouteId)
        .sort((a, b) => a.sequence_order - b.sequence_order),
    [stops, trackedRouteId]
  );
  const trackedPickupStop =
    myPass && trackedRouteId === myPass.route_id
      ? trackedStops.find((s) => s.id === myPass.pickup_stop_id) || null
      : null;
  const trackedLocation = trackedBus
    ? locations.find((l) => l.bus_id === trackedBus.id) || null
    : null;
  const liveActive = Boolean(
    trackedLocation && trackedLocation.is_sharing && !isStale(trackedLocation.updated_at, now)
  );
  const liveStale = Boolean(
    trackedLocation && trackedLocation.is_sharing && isStale(trackedLocation.updated_at, now)
  );

  const eta =
    liveActive && trackedLocation && trackedPickupStop
      ? estimateEta({
          busLat: trackedLocation.latitude,
          busLng: trackedLocation.longitude,
          stopLat: trackedPickupStop.latitude,
          stopLng: trackedPickupStop.longitude,
          speedKmh: trackedLocation.speed_kmh,
          now,
        })
      : null;

  const trackedMarkers: MapMarker[] = [
    {
      id: 'campus',
      lat: CAMPUS.lat,
      lng: CAMPUS.lng,
      kind: 'campus',
      label: CAMPUS.name,
      sublabel: CAMPUS.city,
    },
    ...trackedStops.map((stop) => ({
      id: stop.id,
      lat: stop.latitude,
      lng: stop.longitude,
      kind: stop.id === trackedPickupStop?.id ? ('pickup' as const) : ('stop' as const),
      label: stop.name,
      sublabel: `Stop ${stop.sequence_order} · ${stop.scheduled_time}${
        stop.id === trackedPickupStop?.id ? ' · Your stop' : ''
      }`,
    })),
  ];
  if (
    trackedBus &&
    trackedLocation &&
    Number.isFinite(trackedLocation.latitude) &&
    Number.isFinite(trackedLocation.longitude) &&
    !(trackedLocation.latitude === 0 && trackedLocation.longitude === 0)
  ) {
    trackedMarkers.push({
      id: trackedBus.id,
      lat: trackedLocation.latitude,
      lng: trackedLocation.longitude,
      kind: 'bus',
      label: trackedBus.bus_number,
      sublabel: liveActive
        ? `Live · ${trackedLocation.speed_kmh.toFixed(0)} km/h`
        : `Last known · ${relativeTime(trackedLocation.updated_at, now)}`,
      live: liveActive,
    });
  }
  const trackedLine: [number, number][] = trackedStops.map((s) => [s.latitude, s.longitude]);
  const mapCenter: [number, number] = trackedStops.length
    ? [trackedStops[0].latitude, trackedStops[0].longitude]
    : [CAMPUS.lat, CAMPUS.lng];

  const routeDistance = routeDistanceKm(trackedStops);
  const relevantAnnouncements = useMemo(
    () =>
      announcements
        .filter((a) => !a.route_id || a.route_id === myRouteId || a.route_id === trackedRouteId)
        .sort((a, b) => (b.created_at?.getTime() || 0) - (a.created_at?.getTime() || 0)),
    [announcements, myRouteId, trackedRouteId]
  );

  // Show a popup when the admin broadcasts a new notice. The existing notices
  // section stays as it is. Seen IDs are stored per student so each notice pops once.
  const seenKey = profile ? `digibus_seen_announcements_v2_${profile.id}` : '';
  useEffect(() => {
    if (!seenKey) return;
    try {
      const raw = localStorage.getItem(seenKey);
      const parsed = raw ? JSON.parse(raw) : [];
      seenAnnouncementsRef.current = new Set(Array.isArray(parsed) ? parsed : []);
    } catch {
      seenAnnouncementsRef.current = new Set();
    }
  }, [seenKey]);

  useEffect(() => {
    if (!seenKey) return;
    const unseen = relevantAnnouncements.filter((a) => !seenAnnouncementsRef.current.has(a.id));
    if (unseen.length === 0) return;
    unseen.forEach((a) => seenAnnouncementsRef.current.add(a.id));
    try {
      const ids = Array.from(seenAnnouncementsRef.current).slice(-200);
      localStorage.setItem(seenKey, JSON.stringify(ids));
    } catch {
      // localStorage may be unavailable; the in-memory set still prevents repeats.
    }
    setPopupAnnouncement(unseen[0]);
  }, [relevantAnnouncements, seenKey]);

  const eligible = myPass?.validity_status === 'eligible';
  const hasPass = Boolean(myPass);

  return (
    <>
      <SectionHeader
        eyebrow={`Today · ${today}`}
        title={`Hello, ${profile?.full_name?.split(' ')[0] || 'student'}`}
        description="Your bus briefing, live route tracker and digital identity card for today."
        actions={
          myPass ? (
            <Badge tone={eligible ? 'ok' : myPass.validity_status === 'pending' ? 'warn' : 'bad'}>
              Pass {VALIDITY_LABEL[myPass.validity_status]}
            </Badge>
          ) : (
            <Badge tone="off">No pass</Badge>
          )
        }
      />

      {myPass && !eligible && (
        <div className="mb-5 flex items-start gap-3 rounded-xl border border-bad/30 bg-bad/5 px-4 py-3.5">
          <AlertTriangle className="mt-0.5 h-5 w-5 flex-shrink-0 text-bad" />
          <div>
            <p className="text-sm font-bold text-bad">
              Boarding blocked — your pass is {VALIDITY_LABEL[myPass.validity_status].toLowerCase()}
            </p>
            <p className="mt-0.5 text-xs text-ink-2">
              {myPass.validity_status === 'suspended'
                ? 'A transport administrator suspended this pass. Visit the transport office to resolve it.'
                : myPass.validity_status === 'expired'
                  ? `This pass expired on ${myPass.valid_until}. Contact the transport office to renew it.`
                  : 'Your pass is waiting for approval or fee confirmation from the transport office.'}
            </p>
          </div>
        </div>
      )}

      {/* Today's bus briefing */}
      <section aria-label="Today's bus briefing">
        {!hasPass ? (
          <Card className="p-5">
            <EmptyState
              icon={<BusIcon className="h-6 w-6" />}
              title="No bus pass assigned yet"
              description="Visit the transport office to get a bus pass and route assignment. Your briefing will appear here."
            />
          </Card>
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            {/* Going to campus */}
            <Card className="overflow-hidden">
              <div className="flex items-center justify-between border-b border-line bg-[#0F172A] px-5 py-3 text-white">
                <div>
                  <p className="num text-[10px] font-bold uppercase tracking-[0.14em] text-white/60">
                    Morning pick-up
                  </p>
                  <h2 className="text-sm font-extrabold">Taking you to campus today</h2>
                </div>
                {briefing.toCampus.substituted ? (
                  <span className="num rounded border border-[#FDE68A]/40 bg-[#FDE68A]/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#FDE68A]">
                    Substitution
                  </span>
                ) : (
                  <Badge tone={eligible ? 'ok' : 'off'} className="border-white/20 bg-white/10 text-white">
                    {eligible ? 'Eligible' : 'Blocked'}
                  </Badge>
                )}
              </div>
              <div className="p-5">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <p className="num text-3xl font-extrabold tracking-tight text-ink">
                      {briefing.toCampus.bus?.bus_number || 'Not assigned'}
                    </p>
                    <p className="num mt-1 text-[11px] text-off">
                      {briefing.toCampus.bus?.registration_plate || '—'}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="num text-[10px] font-bold uppercase tracking-[0.12em] text-off">
                      First departure
                    </p>
                    <p className="num text-lg font-extrabold text-ink">
                      {briefing.toCampus.route
                        ? stopTimeFor(briefing.toCampus.route.id, 'first')
                        : '—'}
                    </p>
                  </div>
                </div>
                <div className="mt-4 grid gap-2 rounded-lg border border-line bg-canvas px-4 py-3 text-xs sm:grid-cols-2">
                  <div>
                    <p className="num text-[9px] font-bold uppercase tracking-[0.12em] text-off">Route</p>
                    <p className="mt-0.5 font-semibold text-ink">
                      {briefing.toCampus.route
                        ? `${briefing.toCampus.route.code} · ${briefing.toCampus.route.name}`
                        : 'Not assigned'}
                    </p>
                  </div>
                  <div>
                    <p className="num text-[9px] font-bold uppercase tracking-[0.12em] text-off">
                      Your pick-up
                    </p>
                    <p className="mt-0.5 font-semibold text-ink">
                      {myPickupStop ? `${myPickupStop.name} · ${myPickupStop.scheduled_time}` : 'Not assigned'}
                    </p>
                  </div>
                </div>
                <p className="mt-3 text-xs text-ink-2">
                  {briefing.toCampus.dispatch?.note ||
                    (briefing.toCampus.substituted
                      ? 'A different bus is running your route today.'
                      : 'Regular service. No change for today.')}
                </p>
              </div>
            </Card>

            {/* Coming from campus */}
            <Card className="overflow-hidden">
              <div className="flex items-center justify-between border-b border-line bg-[#0F172A] px-5 py-3 text-white">
                <div>
                  <p className="num text-[10px] font-bold uppercase tracking-[0.14em] text-white/60">
                    Evening drop
                  </p>
                  <h2 className="text-sm font-extrabold">Coming to pick you up</h2>
                </div>
                {briefing.fromCampus.substituted ? (
                  <span className="num rounded border border-[#FDE68A]/40 bg-[#FDE68A]/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#FDE68A]">
                    Substitution
                  </span>
                ) : (
                  <Badge tone={eligible ? 'ok' : 'off'} className="border-white/20 bg-white/10 text-white">
                    {eligible ? 'Eligible' : 'Blocked'}
                  </Badge>
                )}
              </div>
              <div className="p-5">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <p className="num text-3xl font-extrabold tracking-tight text-ink">
                      {briefing.fromCampus.bus?.bus_number || 'Not assigned'}
                    </p>
                    <p className="num mt-1 text-[11px] text-off">
                      {briefing.fromCampus.bus?.registration_plate || '—'}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="num text-[10px] font-bold uppercase tracking-[0.12em] text-off">
                      Campus departure
                    </p>
                    <p className="num text-lg font-extrabold text-ink">
                      {briefing.fromCampus.route
                        ? stopTimeFor(briefing.fromCampus.route.id, 'last')
                        : '—'}
                    </p>
                  </div>
                </div>
                <div className="mt-4 grid gap-2 rounded-lg border border-line bg-canvas px-4 py-3 text-xs sm:grid-cols-2">
                  <div>
                    <p className="num text-[9px] font-bold uppercase tracking-[0.12em] text-off">Route</p>
                    <p className="mt-0.5 font-semibold text-ink">
                      {briefing.fromCampus.route
                        ? `${briefing.fromCampus.route.code} · ${briefing.fromCampus.route.name}`
                        : 'Not assigned'}
                    </p>
                  </div>
                  <div>
                    <p className="num text-[9px] font-bold uppercase tracking-[0.12em] text-off">Status</p>
                    <p className="mt-0.5 font-semibold text-ink">
                      {briefing.fromCampus.dispatch ? 'Published for today' : 'Regular service'}
                    </p>
                  </div>
                </div>
                <p className="mt-3 text-xs text-ink-2">
                  {briefing.fromCampus.dispatch?.note ||
                    (briefing.fromCampus.substituted
                      ? 'A different bus is running your route today.'
                      : 'Regular service. No change for today.')}
                </p>
              </div>
            </Card>
          </div>
        )}
      </section>

      {popupAnnouncement && (
        <BroadcastPopup
          announcement={popupAnnouncement}
          routeLabel={
            popupAnnouncement.route_id
              ? routes.find((r) => r.id === popupAnnouncement.route_id)?.code
              : undefined
          }
          busLabel={
            popupAnnouncement.bus_id
              ? buses.find((b) => b.id === popupAnnouncement.bus_id)?.bus_number
              : undefined
          }
          onClose={() => setPopupAnnouncement(null)}
        />
      )}

      {/* Daily notices */}
      {relevantAnnouncements.length > 0 && (
        <Card className="mt-4">
          <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
            <div className="flex items-center gap-2">
              <Megaphone className="h-4 w-4 text-ink-2" />
              <div>
                <p className="num text-[10px] font-bold uppercase tracking-[0.12em] text-off">
                  Daily service notices
                </p>
                <h2 className="text-sm font-bold text-ink">Changes for today</h2>
              </div>
            </div>
            <Badge tone="neutral">{relevantAnnouncements.length}</Badge>
          </div>
          <ul className="divide-y divide-line">
            {relevantAnnouncements.map((ann) => (
              <li key={ann.id} className="px-5 py-3.5">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-bold text-ink">{ann.title}</p>
                  {ann.route_id ? (
                    <Badge tone="neutral">
                      {routes.find((r) => r.id === ann.route_id)?.code || 'Route'}
                    </Badge>
                  ) : (
                    <Badge tone="neutral">All routes</Badge>
                  )}
                  {ann.bus_id && (
                    <Badge tone="neutral">
                      {buses.find((b) => b.id === ann.bus_id)?.bus_number || 'Bus'}
                    </Badge>
                  )}
                </div>
                <p className="mt-1 text-sm text-ink-2">{ann.message}</p>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {/* Live route tracker */}
      <section id="tracker" className="mt-8 scroll-mt-20">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="num text-[10px] font-bold uppercase tracking-[0.14em] text-off">Live GPS</p>
            <h2 className="text-xl font-extrabold tracking-tight text-ink">Live route tracker</h2>
          </div>
          <div className="inline-flex rounded-lg border border-line bg-surface p-1">
            {(
              [
                { dir: 'to_campus' as TripDirection, label: 'Morning pick-up' },
                { dir: 'from_campus' as TripDirection, label: 'Evening drop' },
              ]
            ).map((item) => (
              <button
                key={item.dir}
                type="button"
                onClick={() => setDirection(item.dir)}
                className={`rounded-md px-3 py-1.5 text-xs font-bold transition-colors ${
                  direction === item.dir ? 'bg-ink text-white' : 'text-ink-2 hover:text-ink'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {!hasPass ? (
          <EmptyState
            icon={<MapPin className="h-6 w-6" />}
            title="No route to track yet"
            description="Your route tracker appears after the transport office issues your pass."
          />
        ) : (
          <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
            <Card className="overflow-hidden">
              <RouteMap
                center={mapCenter}
                zoom={12}
                markers={trackedMarkers}
                polyline={trackedLine}
                fitMarkers
                className="h-[420px] rounded-none border-0"
              />
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-5 py-3">
                <div className="flex items-center gap-2">
                  <span className="num text-xs font-bold text-ink">
                    {trackedRoute ? `${trackedRoute.code} · ${trackedRoute.name}` : 'Route'}
                  </span>
                  {trackedBus && (
                    <span className="num rounded border border-line bg-canvas px-1.5 py-0.5 text-[10px] font-bold text-ink-2">
                      {trackedBus.bus_number}
                    </span>
                  )}
                </div>
                <span className="num text-[10px] uppercase tracking-[0.1em] text-off">
                  {trackedStops.length} stops · {formatKm(routeDistance)} route
                </span>
              </div>
            </Card>

            <div className="space-y-4">
              {/* Live state / ETA */}
              <Card className="p-5">
                <div className="flex items-center justify-between">
                  <p className="num text-[10px] font-bold uppercase tracking-[0.12em] text-off">
                    Bus status
                  </p>
                  {liveActive ? (
                    <Badge tone="ok">
                      <Radio className="h-3 w-3" /> Live
                    </Badge>
                  ) : liveStale ? (
                    <Badge tone="warn">
                      <AlertTriangle className="h-3 w-3" /> Stale signal
                    </Badge>
                  ) : (
                    <Badge tone="off">
                      <WifiOff className="h-3 w-3" /> Offline
                    </Badge>
                  )}
                </div>

                {liveActive && trackedLocation ? (
                  <>
                    <p className="mt-3 flex items-baseline gap-2">
                      <span className="num text-3xl font-extrabold tracking-tight text-ink">
                        {eta ? `~${eta.etaMinutes} min` : `${trackedLocation.speed_kmh.toFixed(0)} km/h`}
                      </span>
                    </p>
                    <p className="mt-1 text-xs text-ink-2">
                      {eta && trackedPickupStop
                        ? `Arriving at ${trackedPickupStop.name} around ${formatClock(eta.etaTime)}`
                        : 'Live bus location is updating.'}
                    </p>
                    <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-line pt-3 text-xs">
                      <div>
                        <dt className="num text-[9px] font-bold uppercase tracking-[0.1em] text-off">
                          Distance to stop
                        </dt>
                        <dd className="num mt-0.5 font-bold text-ink">
                          {eta ? formatKm(eta.roadKm) : '—'}
                        </dd>
                      </div>
                      <div>
                        <dt className="num text-[9px] font-bold uppercase tracking-[0.1em] text-off">
                          Speed
                        </dt>
                        <dd className="num mt-0.5 font-bold text-ink">
                          {trackedLocation.speed_kmh.toFixed(0)} km/h
                        </dd>
                      </div>
                      <div>
                        <dt className="num text-[9px] font-bold uppercase tracking-[0.1em] text-off">
                          Last update
                        </dt>
                        <dd className="num mt-0.5 font-bold text-ink">
                          {relativeTime(trackedLocation.updated_at, now)}
                        </dd>
                      </div>
                      <div>
                        <dt className="num text-[9px] font-bold uppercase tracking-[0.1em] text-off">
                          Estimate method
                        </dt>
                        <dd className="mt-0.5 font-bold text-ink">Distance + live speed</dd>
                      </div>
                    </dl>
                  </>
                ) : liveStale && trackedLocation ? (
                  <>
                    <p className="mt-3 text-sm font-bold text-warn">Signal is stale</p>
                    <p className="mt-1 text-xs text-ink-2">
                      The bus stopped sending updates {relativeTime(trackedLocation.updated_at, now)}.
                      Showing the last known position. Wait for the next heartbeat.
                    </p>
                  </>
                ) : (
                  <>
                    <p className="mt-3 text-sm font-bold text-ink">
                      {trackedDispatch || myPass
                        ? 'Bus is offline / not sharing yet'
                        : 'No trip assigned'}
                    </p>
                    <p className="mt-1 text-xs text-ink-2">
                      The live marker appears when the driver starts sharing GPS for this trip. Your
                      scheduled time is{' '}
                      <span className="num font-semibold text-ink">
                        {trackedPickupStop?.scheduled_time || '—'}
                      </span>
                      .
                    </p>
                  </>
                )}
              </Card>

              {/* Ordered stop list */}
              <Card>
                <div className="border-b border-line px-4 py-3">
                  <p className="num text-[10px] font-bold uppercase tracking-[0.12em] text-off">
                    Stopping pattern
                  </p>
                  <h3 className="text-sm font-bold text-ink">
                    {trackedRoute ? `${trackedRoute.code} stops` : 'Stops'}
                  </h3>
                </div>
                {trackedStops.length === 0 ? (
                  <div className="p-4 text-xs text-ink-2">No stops added to this route yet.</div>
                ) : (
                  <ol className="max-h-[360px] divide-y divide-line overflow-y-auto">
                    {trackedStops.map((stop, index) => {
                      const isPickup = stop.id === trackedPickupStop?.id;
                      return (
                        <li
                          key={stop.id}
                          className={`flex items-center gap-3 px-4 py-2.5 ${
                            isPickup ? 'bg-ok/5' : ''
                          }`}
                        >
                          <span
                            className={`num flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full border text-[10px] font-bold ${
                              isPickup
                                ? 'border-ok bg-ok text-white'
                                : 'border-line bg-canvas text-ink'
                            }`}
                          >
                            {index + 1}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p
                              className={`truncate text-xs ${
                                isPickup ? 'font-extrabold text-ink' : 'font-medium text-ink'
                              }`}
                            >
                              {stop.name}
                            </p>
                            {isPickup && (
                              <p className="num text-[9px] font-bold uppercase tracking-[0.1em] text-ok">
                                Your pick-up stop
                              </p>
                            )}
                          </div>
                          <span className="num flex items-center gap-1 text-[11px] font-semibold text-ink-2">
                            <Clock className="h-3 w-3 text-off" /> {stop.scheduled_time}
                          </span>
                        </li>
                      );
                    })}
                  </ol>
                )}
              </Card>
            </div>
          </div>
        )}
      </section>

      {/* Digital identity card */}
      <section id="pass" className="mt-8 scroll-mt-20">
        <div className="mb-4">
          <p className="num text-[10px] font-bold uppercase tracking-[0.14em] text-off">Digital ID</p>
          <h2 className="text-xl font-extrabold tracking-tight text-ink">Digital identity card</h2>
        </div>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
          {profile && (
            <DigitalPassCard
              profile={profile}
              pass={myPass}
              bus={myAssignedBus}
              route={myRoute}
              stop={myPickupStop}
            />
          )}
          <Card className="flex-1 p-5">
            <p className="num text-[10px] font-bold uppercase tracking-[0.12em] text-off">
              Pass details
            </p>
            <dl className="mt-3 space-y-3 text-sm">
              <div className="flex items-start justify-between gap-3 border-b border-line pb-3">
                <dt className="flex items-center gap-2 text-xs text-ink-2">
                  <CalendarClock className="h-3.5 w-3.5 text-off" /> Valid from → until
                </dt>
                <dd className="num text-right text-xs font-semibold text-ink">
                  {myPass ? `${myPass.valid_from} → ${myPass.valid_until}` : '—'}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-3 border-b border-line pb-3">
                <dt className="flex items-center gap-2 text-xs text-ink-2">
                  <BusIcon className="h-3.5 w-3.5 text-off" /> Assigned bus
                </dt>
                <dd className="num text-right text-xs font-semibold text-ink">
                  {myAssignedBus?.bus_number || 'Not assigned'}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-3 border-b border-line pb-3">
                <dt className="flex items-center gap-2 text-xs text-ink-2">
                  <MapPin className="h-3.5 w-3.5 text-off" /> Pick-up stop
                </dt>
                <dd className="text-right text-xs font-semibold text-ink">
                  {myPickupStop?.name || 'Not assigned'}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-3">
                <dt className="flex items-center gap-2 text-xs text-ink-2">
                  <Navigation className="h-3.5 w-3.5 text-off" /> Show at boarding
                </dt>
                <dd className="max-w-[220px] text-right text-xs text-ink-2">
                  Open this card and show the QR. The driver scans or types the pass serial.
                </dd>
              </div>
            </dl>
            {myPass && (
              <div className="mt-4">
                <InlineNotice tone={eligible ? 'ok' : 'bad'}>
                  {eligible
                    ? 'Your pass is eligible. Board only the assigned bus from your pick-up stop.'
                    : `Your pass is ${VALIDITY_LABEL[myPass.validity_status].toLowerCase()} and cannot be used for boarding.`}
                </InlineNotice>
              </div>
            )}
            <div className="mt-4 flex flex-wrap gap-2">
              <a
                href="#tracker"
                className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-2 text-xs font-semibold text-ink hover:border-line-strong"
              >
                Track live bus <ArrowRight className="h-3.5 w-3.5" />
              </a>
            </div>
          </Card>
        </div>
      </section>
    </>
  );
}

export default function StudentPage() {
  return (
    <AuthGuard allow="student">
      <StudentContent />
    </AuthGuard>
  );
}
