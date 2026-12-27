'use client';

import { useEffect, useMemo, useState } from 'react';
import { Bus as BusIcon, Clock, MapPinned, Radio, RefreshCw } from 'lucide-react';
import AuthGuard from '@/components/AuthGuard';
import RouteMap, { MapMarker } from '@/components/RouteMap';
import { Badge, Card, EmptyState, SectionHeader } from '@/components/ui';
import {
  subscribeBuses,
  subscribeLiveLocations,
  subscribeProfiles,
  subscribeRoutes,
} from '@/lib/firestore';
import { Bus, BusRoute, LiveLocation, Profile, DIRECTION_SHORT } from '@/lib/types';
import { CAMPUS } from '@/lib/constants';
import { isStale, relativeTime } from '@/lib/geo';

function liveState(location: LiveLocation | undefined, now: Date) {
  if (!location) return { label: 'No GPS', tone: 'off' as const, active: false };
  if (!location.is_sharing) return { label: 'Offline', tone: 'off' as const, active: false };
  if (isStale(location.updated_at, now)) return { label: 'Stale GPS', tone: 'warn' as const, active: false };
  return { label: 'On trip', tone: 'ok' as const, active: true };
}

function LiveFleetContent() {
  const [buses, setBuses] = useState<Bus[]>([]);
  const [routes, setRoutes] = useState<BusRoute[]>([]);
  const [locations, setLocations] = useState<LiveLocation[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    const unsubs = [
      subscribeBuses(setBuses),
      subscribeRoutes(setRoutes),
      subscribeLiveLocations(setLocations),
      subscribeProfiles(setProfiles),
    ];
    const timer = setInterval(() => setNow(new Date()), 5000);
    return () => {
      unsubs.forEach((u) => u());
      clearInterval(timer);
    };
  }, []);

  const activeBuses = useMemo(
    () =>
      buses
        .filter((b) => b.status === 'active')
        .sort((a, b) => a.bus_number.localeCompare(b.bus_number)),
    [buses]
  );

  const markers: MapMarker[] = useMemo(() => {
    const list: MapMarker[] = [];
    activeBuses.forEach((bus) => {
      const loc = locations.find((l) => l.bus_id === bus.id);
      if (!loc || !Number.isFinite(loc.latitude) || !Number.isFinite(loc.longitude)) return;
      if (loc.latitude === 0 && loc.longitude === 0) return;
      const state = liveState(loc, now);
      const route = routes.find((r) => r.id === bus.route_id);
      const driver = profiles.find((p) => p.id === bus.assigned_driver_id);
      list.push({
        id: bus.id,
        lat: loc.latitude,
        lng: loc.longitude,
        kind: 'bus',
        label: bus.bus_number,
        sublabel: [
          route ? `${route.code} · ${route.name}` : 'No route',
          driver?.full_name,
          `${state.label} · ${DIRECTION_SHORT[loc.trip_direction]}`,
        ]
          .filter(Boolean)
          .join(' · '),
        live: state.active,
      });
    });
    return list;
  }, [activeBuses, locations, routes, profiles, now]);

  const counts = useMemo(() => {
    let onTrip = 0;
    let stale = 0;
    let offline = 0;
    let noGps = 0;
    activeBuses.forEach((bus) => {
      const loc = locations.find((l) => l.bus_id === bus.id);
      const state = liveState(loc, now);
      if (state.active) onTrip += 1;
      else if (state.label === 'Stale GPS') stale += 1;
      else if (state.label === 'Offline') offline += 1;
      else noGps += 1;
    });
    return { onTrip, stale, offline, noGps };
  }, [activeBuses, locations, now]);

  const routeLabel = (id: string | null) => {
    const r = routes.find((x) => x.id === id);
    return r ? `${r.code} · ${r.name}` : 'No route assigned';
  };
  const driverLabel = (id: string | null) =>
    profiles.find((p) => p.id === id)?.full_name || 'No driver assigned';

  return (
    <>
      <SectionHeader
        eyebrow="Live operations"
        title="Live fleet overview"
        description="All active buses on one map with GPS heartbeat age and stale-signal warnings."
      />

      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: 'On trip', value: counts.onTrip, tone: 'ok' as const },
          { label: 'Stale GPS', value: counts.stale, tone: 'warn' as const },
          { label: 'Offline', value: counts.offline, tone: 'off' as const },
          { label: 'No GPS record', value: counts.noGps, tone: 'off' as const },
        ].map((item) => (
          <Card key={item.label} className="flex items-center justify-between p-4">
            <div>
              <p className="num text-[10px] font-bold uppercase tracking-[0.12em] text-off">{item.label}</p>
              <p className="num mt-1.5 text-2xl font-extrabold text-ink">{item.value}</p>
            </div>
            <Badge tone={item.tone}>{item.tone === 'ok' ? 'Live' : item.tone === 'warn' ? 'Check' : 'Off'}</Badge>
          </Card>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
            <div>
              <p className="num text-[10px] font-bold uppercase tracking-[0.12em] text-off">Fleet map</p>
              <h2 className="text-sm font-bold text-ink">Active buses · Jaipur network</h2>
            </div>
            <span className="num flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.1em] text-off">
              <RefreshCw className="h-3 w-3" /> Auto refresh 5s
            </span>
          </div>
          <RouteMap
            center={[CAMPUS.lat, CAMPUS.lng]}
            zoom={12}
            markers={[
              {
                id: 'campus',
                lat: CAMPUS.lat,
                lng: CAMPUS.lng,
                kind: 'campus',
                label: CAMPUS.name,
                sublabel: CAMPUS.city,
              },
              ...markers,
            ]}
            fitMarkers
            className="h-[520px] rounded-none border-0"
          />
        </Card>

        <div className="space-y-3">
          {activeBuses.length === 0 ? (
            <EmptyState
              icon={<BusIcon className="h-6 w-6" />}
              title="No active buses"
              description="Set a bus to active in Fleet & Drivers to see it here."
            />
          ) : (
            activeBuses.map((bus) => {
              const loc = locations.find((l) => l.bus_id === bus.id);
              const state = liveState(loc, now);
              return (
                <Card key={bus.id} className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`flex h-9 w-9 items-center justify-center rounded-lg border ${
                          state.active
                            ? 'border-ok/25 bg-ok/10 text-ok-strong'
                            : 'border-line bg-canvas text-off'
                        }`}
                      >
                        <BusIcon className="h-4 w-4" />
                      </span>
                      <div>
                        <p className="num text-sm font-extrabold text-ink">{bus.bus_number}</p>
                        <p className="num text-[10px] text-off">{bus.registration_plate}</p>
                      </div>
                    </div>
                    <Badge tone={state.tone}>{state.label}</Badge>
                  </div>

                  <dl className="mt-3 space-y-1.5 border-t border-line pt-3 text-[11px]">
                    <div className="flex justify-between gap-2">
                      <dt className="text-off">Route</dt>
                      <dd className="truncate text-right font-medium text-ink">{routeLabel(bus.route_id)}</dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-off">Driver</dt>
                      <dd className="truncate text-right font-medium text-ink">
                        {driverLabel(bus.assigned_driver_id)}
                      </dd>
                    </div>
                    {loc && (
                      <>
                        <div className="flex justify-between gap-2">
                          <dt className="text-off">Trip</dt>
                          <dd className="text-right font-medium text-ink">
                            {DIRECTION_SHORT[loc.trip_direction]}
                          </dd>
                        </div>
                        <div className="flex justify-between gap-2">
                          <dt className="text-off">Speed</dt>
                          <dd className="num text-right font-medium text-ink">
                            {loc.speed_kmh.toFixed(0)} km/h
                          </dd>
                        </div>
                        <div className="flex justify-between gap-2">
                          <dt className="flex items-center gap-1 text-off">
                            <Clock className="h-3 w-3" /> Heartbeat
                          </dt>
                          <dd
                            className={`num text-right font-semibold ${
                              state.tone === 'warn' ? 'text-warn' : 'text-ink'
                            }`}
                          >
                            {relativeTime(loc.updated_at, now)}
                          </dd>
                        </div>
                        <div className="flex justify-between gap-2">
                          <dt className="flex items-center gap-1 text-off">
                            <MapPinned className="h-3 w-3" /> Coordinates
                          </dt>
                          <dd className="num text-right text-ink">
                            {loc.latitude.toFixed(4)}, {loc.longitude.toFixed(4)}
                          </dd>
                        </div>
                      </>
                    )}
                  </dl>
                  {state.label === 'Stale GPS' && (
                    <p className="mt-3 flex items-start gap-1.5 rounded-md border border-warn/25 bg-warn/5 px-2.5 py-2 text-[11px] text-warn">
                      <Radio className="mt-0.5 h-3 w-3 flex-shrink-0" />
                      No heartbeat for more than 45 seconds. Ask the driver to keep the trip screen open.
                    </p>
                  )}
                </Card>
              );
            })
          )}
        </div>
      </div>
    </>
  );
}

export default function LiveFleetPage() {
  return (
    <AuthGuard allow="admin">
      <LiveFleetContent />
    </AuthGuard>
  );
}
