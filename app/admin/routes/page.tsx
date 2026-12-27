'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Edit2,
  Loader2,
  MapPin,
  Plus,
  Route as RouteIcon,
  Trash2,
} from 'lucide-react';
import AuthGuard from '@/components/AuthGuard';
import RouteMap, { MapMarker } from '@/components/RouteMap';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  Modal,
  SectionHeader,
  Select,
  Textarea,
} from '@/components/ui';
import { ToastView, errorText, useToast } from '@/components/Toast';
import {
  addRoute,
  addStop,
  deleteRouteCascade,
  deleteStop,
  reorderStops,
  subscribeRoutes,
  subscribeStops,
  updateRoute,
  updateStop,
} from '@/lib/firestore';
import { BusRoute, BusStop, RouteShift } from '@/lib/types';
import { CAMPUS } from '@/lib/constants';
import { routeSchema, stopSchema, zodErrorMap } from '@/lib/validation';

interface RouteForm {
  name: string;
  code: string;
  shift: RouteShift;
  active_date: string;
  notes: string;
}

interface StopForm {
  name: string;
  scheduled_time: string;
  sequence_order: string;
  latitude: string;
  longitude: string;
}

const EMPTY_ROUTE: RouteForm = {
  name: '',
  code: '',
  shift: 'both',
  active_date: '',
  notes: '',
};

const SHIFT_LABEL: Record<RouteShift, string> = {
  morning_pickup: 'Morning pick-up',
  evening_drop: 'Evening drop',
  both: 'Both shifts',
};

function RoutesContent() {
  const { toast, show, clear } = useToast();
  const [routes, setRoutes] = useState<BusRoute[]>([]);
  const [stops, setStops] = useState<BusStop[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [saving, setSaving] = useState(false);

  const [routeModalOpen, setRouteModalOpen] = useState(false);
  const [editingRoute, setEditingRoute] = useState<BusRoute | null>(null);
  const [routeForm, setRouteForm] = useState<RouteForm>(EMPTY_ROUTE);
  const [routeErrors, setRouteErrors] = useState<Record<string, string>>({});
  const [routeToDelete, setRouteToDelete] = useState<BusRoute | null>(null);

  const [stopModalOpen, setStopModalOpen] = useState(false);
  const [editingStop, setEditingStop] = useState<BusStop | null>(null);
  const [stopForm, setStopForm] = useState<StopForm>({
    name: '',
    scheduled_time: '07:00',
    sequence_order: '1',
    latitude: String(CAMPUS.lat),
    longitude: String(CAMPUS.lng),
  });
  const [stopErrors, setStopErrors] = useState<Record<string, string>>({});
  const [stopToDelete, setStopToDelete] = useState<BusStop | null>(null);

  useEffect(() => {
    const unsubs = [subscribeRoutes(setRoutes), subscribeStops(setStops)];
    return () => unsubs.forEach((u) => u());
  }, []);

  const effectiveSelectedId = routes.some((r) => r.id === selectedId)
    ? selectedId
    : routes[0]?.id || '';

  const selectedRoute = routes.find((r) => r.id === effectiveSelectedId) || null;
  const routeStops = useMemo(
    () =>
      stops
        .filter((s) => s.route_id === effectiveSelectedId)
        .sort((a, b) => a.sequence_order - b.sequence_order),
    [stops, effectiveSelectedId]
  );

  const mapMarkers: MapMarker[] = routeStops.map((stop) => ({
    id: stop.id,
    lat: stop.latitude,
    lng: stop.longitude,
    kind: 'stop',
    label: stop.name,
    sublabel: `Stop ${stop.sequence_order} · ${stop.scheduled_time}`,
  }));

  const routeLine: [number, number][] = routeStops.map((s) => [s.latitude, s.longitude]);
  const mapCenter: [number, number] = routeStops.length
    ? [routeStops[0].latitude, routeStops[0].longitude]
    : [CAMPUS.lat, CAMPUS.lng];

  const openAddRoute = () => {
    setEditingRoute(null);
    setRouteForm(EMPTY_ROUTE);
    setRouteErrors({});
    setRouteModalOpen(true);
  };

  const openEditRoute = (route: BusRoute) => {
    setEditingRoute(route);
    setRouteForm({
      name: route.name,
      code: route.code,
      shift: route.shift,
      active_date: route.active_date || '',
      notes: route.notes || '',
    });
    setRouteErrors({});
    setRouteModalOpen(true);
  };

  const saveRoute = async () => {
    const parsed = routeSchema.safeParse({
      ...routeForm,
      active_date: routeForm.active_date || null,
      notes: routeForm.notes.trim() || null,
    });
    if (!parsed.success) {
      setRouteErrors(zodErrorMap(parsed.error));
      return;
    }
    setRouteErrors({});
    setSaving(true);
    try {
      if (editingRoute) {
        await updateRoute(editingRoute.id, parsed.data);
        show('Route updated.');
      } else {
        await addRoute(parsed.data);
        show('Route added. Add stops next.');
      }
      setRouteModalOpen(false);
    } catch (err) {
      show(errorText(err), 'bad');
    }
    setSaving(false);
  };

  const removeRoute = async () => {
    if (!routeToDelete) return;
    setSaving(true);
    try {
      await deleteRouteCascade(routeToDelete.id);
      show('Route and its stops deleted. Linked buses were unassigned.');
      setRouteToDelete(null);
    } catch (err) {
      show(errorText(err), 'bad');
    }
    setSaving(false);
  };

  const openAddStop = () => {
    if (!selectedRoute) return;
    setEditingStop(null);
    const last = routeStops[routeStops.length - 1];
    setStopForm({
      name: '',
      scheduled_time: last?.scheduled_time || '07:00',
      sequence_order: String(routeStops.length + 1),
      latitude: String(last?.latitude ?? CAMPUS.lat),
      longitude: String(last?.longitude ?? CAMPUS.lng),
    });
    setStopErrors({});
    setStopModalOpen(true);
  };

  const openEditStop = (stop: BusStop) => {
    setEditingStop(stop);
    setStopForm({
      name: stop.name,
      scheduled_time: stop.scheduled_time,
      sequence_order: String(stop.sequence_order),
      latitude: String(stop.latitude),
      longitude: String(stop.longitude),
    });
    setStopErrors({});
    setStopModalOpen(true);
  };

  const saveStop = async () => {
    if (!selectedRoute) return;
    const parsed = stopSchema.safeParse({ ...stopForm, route_id: selectedRoute.id });
    if (!parsed.success) {
      setStopErrors(zodErrorMap(parsed.error));
      return;
    }
    setStopErrors({});
    setSaving(true);
    try {
      if (editingStop) {
        await updateStop(editingStop.id, parsed.data);
        show('Stop updated.');
      } else {
        await addStop(parsed.data);
        show('Stop added.');
      }
      setStopModalOpen(false);
    } catch (err) {
      show(errorText(err), 'bad');
    }
    setSaving(false);
  };

  const removeStop = async () => {
    if (!stopToDelete) return;
    setSaving(true);
    try {
      await deleteStop(stopToDelete.id);
      show('Stop deleted.');
      setStopToDelete(null);
    } catch (err) {
      show(errorText(err), 'bad');
    }
    setSaving(false);
  };

  const moveStop = async (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= routeStops.length) return;
    const ids = routeStops.map((s) => s.id);
    [ids[index], ids[target]] = [ids[target], ids[index]];
    try {
      await reorderStops(routeStops, ids);
    } catch (err) {
      show(errorText(err), 'bad');
    }
  };

  const pendingLat = Number(stopForm.latitude);
  const pendingLng = Number(stopForm.longitude);
  const stopMapMarkers: MapMarker[] = [
    ...routeStops
      .filter((s) => s.id !== editingStop?.id)
      .map((stop) => ({
        id: stop.id,
        lat: stop.latitude,
        lng: stop.longitude,
        kind: 'stop' as const,
        label: stop.name,
      })),
  ];
  if (Number.isFinite(pendingLat) && Number.isFinite(pendingLng)) {
    stopMapMarkers.push({
      id: 'pending-stop',
      lat: pendingLat,
      lng: pendingLng,
      kind: 'pickup',
      label: stopForm.name || 'New stop',
      sublabel: 'Click the map to move this stop',
    });
  }

  return (
    <>
      <ToastView toast={toast} onClose={clear} />
      <SectionHeader
        eyebrow="Network design"
        title="Routes & stops"
        description="Define corridors, ordered stops, arrival times and coordinates."
        actions={
          <Button size="sm" onClick={openAddRoute}>
            <Plus className="h-4 w-4" /> Add route
          </Button>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        {/* Route list */}
        <div className="space-y-3">
          {routes.length === 0 ? (
            <EmptyState
              icon={<RouteIcon className="h-6 w-6" />}
              title="No routes yet"
              description="Add your first route, then add its ordered stops."
            />
          ) : (
            routes
              .slice()
              .sort((a, b) => a.code.localeCompare(b.code))
              .map((route) => {
                const active = route.id === effectiveSelectedId;
                const count = stops.filter((s) => s.route_id === route.id).length;
                return (
                  <Card
                    key={route.id}
                    className={`cursor-pointer p-4 transition-colors ${
                      active ? 'border-ink ring-1 ring-ink/10' : 'hover:border-line-strong'
                    }`}
                  >
                    <div onClick={() => setSelectedId(route.id)}>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="num rounded border border-line bg-canvas px-1.5 py-0.5 text-[10px] font-bold text-ink">
                            {route.code}
                          </span>
                          <p className="text-sm font-bold leading-tight text-ink">{route.name}</p>
                        </div>
                      </div>
                      <p className="mt-2 text-xs text-ink-2">
                        {SHIFT_LABEL[route.shift]} · {count} stop{count === 1 ? '' : 's'}
                      </p>
                      {route.active_date && (
                        <p className="num mt-1 text-[10px] text-off">Active from {route.active_date}</p>
                      )}
                    </div>
                    <div className="mt-3 flex gap-1.5 border-t border-line pt-3">
                      <Button size="sm" variant="secondary" onClick={() => openEditRoute(route)}>
                        <Edit2 className="h-3.5 w-3.5" /> Edit
                      </Button>
                      <Button size="sm" variant="secondary" onClick={() => setRouteToDelete(route)}>
                        <Trash2 className="h-3.5 w-3.5 text-bad" />
                      </Button>
                    </div>
                  </Card>
                );
              })
          )}
        </div>

        {/* Selected route stops + map */}
        <div className="space-y-4">
          {selectedRoute ? (
            <>
              <Card className="overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-3.5">
                  <div>
                    <p className="num text-[10px] font-bold uppercase tracking-[0.12em] text-off">
                      Route map · {selectedRoute.code}
                    </p>
                    <h2 className="text-sm font-bold text-ink">{selectedRoute.name}</h2>
                  </div>
                  <Badge tone="neutral">{routeStops.length} stops</Badge>
                </div>
                <RouteMap
                  center={mapCenter}
                  zoom={12}
                  markers={mapMarkers}
                  polyline={routeLine}
                  fitMarkers
                  className="h-[300px] rounded-none border-0"
                />
              </Card>

              <Card>
                <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
                  <div>
                    <p className="num text-[10px] font-bold uppercase tracking-[0.12em] text-off">
                      Ordered stops
                    </p>
                    <h2 className="text-sm font-bold text-ink">Arrival sequence</h2>
                  </div>
                  <Button size="sm" onClick={openAddStop}>
                    <Plus className="h-4 w-4" /> Add stop
                  </Button>
                </div>
                {routeStops.length === 0 ? (
                  <div className="p-5">
                    <EmptyState
                      icon={<MapPin className="h-6 w-6" />}
                      title="No stops on this route"
                      description="Add stops with arrival times and map coordinates."
                    />
                  </div>
                ) : (
                  <ul className="divide-y divide-line">
                    {routeStops.map((stop, index) => (
                      <li key={stop.id} className="flex items-center gap-3 px-5 py-3">
                        <span className="num flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full border border-line bg-canvas text-[11px] font-bold text-ink">
                          {index + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-ink">{stop.name}</p>
                          <p className="num text-[11px] text-off">
                            {stop.latitude.toFixed(4)}, {stop.longitude.toFixed(4)}
                          </p>
                        </div>
                        <span className="num rounded border border-line bg-canvas px-2 py-1 text-xs font-bold text-ink">
                          {stop.scheduled_time}
                        </span>
                        <div className="flex items-center gap-1">
                          <Button
                            size="sm"
                            variant="secondary"
                            disabled={index === 0}
                            onClick={() => moveStop(index, -1)}
                            aria-label="Move stop up"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            size="sm"
                            variant="secondary"
                            disabled={index === routeStops.length - 1}
                            onClick={() => moveStop(index, 1)}
                            aria-label="Move stop down"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </Button>
                          <Button size="sm" variant="secondary" onClick={() => openEditStop(stop)}>
                            <Edit2 className="h-3.5 w-3.5" />
                          </Button>
                          <Button size="sm" variant="secondary" onClick={() => setStopToDelete(stop)}>
                            <Trash2 className="h-3.5 w-3.5 text-bad" />
                          </Button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </>
          ) : (
            <EmptyState
              icon={<RouteIcon className="h-6 w-6" />}
              title="Select or add a route"
              description="Route details, map and ordered stops will appear here."
            />
          )}
        </div>
      </div>

      {/* Route modal */}
      <Modal
        open={routeModalOpen}
        onClose={() => setRouteModalOpen(false)}
        title={editingRoute ? `Edit route ${editingRoute.code}` : 'Add route'}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Route name" htmlFor="route_name" error={routeErrors.name}>
            <Input
              id="route_name"
              value={routeForm.name}
              onChange={(e) => setRouteForm({ ...routeForm, name: e.target.value })}
              placeholder="North Corridor · Jagatpura Line"
            />
          </Field>
          <Field label="Route code" htmlFor="route_code" error={routeErrors.code}>
            <Input
              id="route_code"
              value={routeForm.code}
              onChange={(e) => setRouteForm({ ...routeForm, code: e.target.value.toUpperCase() })}
              placeholder="N1"
              className="num"
            />
          </Field>
          <Field label="Shift" htmlFor="route_shift" error={routeErrors.shift}>
            <Select
              id="route_shift"
              value={routeForm.shift}
              onChange={(e) => setRouteForm({ ...routeForm, shift: e.target.value as RouteShift })}
            >
              <option value="morning_pickup">Morning pick-up</option>
              <option value="evening_drop">Evening drop</option>
              <option value="both">Both shifts</option>
            </Select>
          </Field>
          <Field label="Active date" htmlFor="route_date" error={routeErrors.active_date}>
            <Input
              id="route_date"
              type="date"
              value={routeForm.active_date}
              onChange={(e) => setRouteForm({ ...routeForm, active_date: e.target.value })}
            />
          </Field>
          <div className="sm:col-span-2">
            <Field label="Notes" htmlFor="route_notes" error={routeErrors.notes}>
              <Textarea
                id="route_notes"
                value={routeForm.notes}
                onChange={(e) => setRouteForm({ ...routeForm, notes: e.target.value })}
                placeholder="Timings, corridor notes, temporary changes"
              />
            </Field>
          </div>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setRouteModalOpen(false)}>
            Cancel
          </Button>
          <Button onClick={saveRoute} disabled={saving}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {editingRoute ? 'Save route' : 'Add route'}
          </Button>
        </div>
      </Modal>

      {/* Stop modal with lat/lng map picker */}
      <Modal
        open={stopModalOpen}
        onClose={() => setStopModalOpen(false)}
        title={editingStop ? `Edit stop ${editingStop.name}` : 'Add stop'}
        widthClass="max-w-3xl"
      >
        <div className="grid gap-5 md:grid-cols-2">
          <div className="space-y-4">
            <Field label="Stop name" htmlFor="stop_name" error={stopErrors.name}>
              <Input
                id="stop_name"
                value={stopForm.name}
                onChange={(e) => setStopForm({ ...stopForm, name: e.target.value })}
                placeholder="Malviya Nagar"
              />
            </Field>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Scheduled time" htmlFor="stop_time" hint="24-hour HH:mm" error={stopErrors.scheduled_time}>
                <Input
                  id="stop_time"
                  type="time"
                  value={stopForm.scheduled_time}
                  onChange={(e) => setStopForm({ ...stopForm, scheduled_time: e.target.value })}
                  className="num"
                />
              </Field>
              <Field label="Sequence" htmlFor="stop_order" error={stopErrors.sequence_order}>
                <Input
                  id="stop_order"
                  type="number"
                  min={1}
                  value={stopForm.sequence_order}
                  onChange={(e) => setStopForm({ ...stopForm, sequence_order: e.target.value })}
                  className="num"
                />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Latitude" htmlFor="stop_lat" error={stopErrors.latitude}>
                <Input
                  id="stop_lat"
                  value={stopForm.latitude}
                  onChange={(e) => setStopForm({ ...stopForm, latitude: e.target.value })}
                  className="num"
                />
              </Field>
              <Field label="Longitude" htmlFor="stop_lng" error={stopErrors.longitude}>
                <Input
                  id="stop_lng"
                  value={stopForm.longitude}
                  onChange={(e) => setStopForm({ ...stopForm, longitude: e.target.value })}
                  className="num"
                />
              </Field>
            </div>
            <p className="text-xs text-ink-2">
              Click anywhere on the map to set the stop coordinates, or type them above.
            </p>
          </div>
          <div>
            <RouteMap
              center={
                Number.isFinite(pendingLat) && Number.isFinite(pendingLng)
                  ? [pendingLat, pendingLng]
                  : mapCenter
              }
              zoom={12}
              markers={stopMapMarkers}
              polyline={routeLine}
              onMapClick={(lat, lng) =>
                setStopForm({ ...stopForm, latitude: lat.toFixed(6), longitude: lng.toFixed(6) })
              }
              className="h-[280px]"
            />
          </div>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setStopModalOpen(false)}>
            Cancel
          </Button>
          <Button onClick={saveStop} disabled={saving}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {editingStop ? 'Save stop' : 'Add stop'}
          </Button>
        </div>
      </Modal>

      {/* Delete route confirm */}
      <Modal
        open={Boolean(routeToDelete)}
        onClose={() => setRouteToDelete(null)}
        title="Delete route"
        widthClass="max-w-md"
      >
        <p className="text-sm text-ink-2">
          Delete <span className="font-bold text-ink">{routeToDelete?.name}</span> and all of its
          stops? Buses assigned to it will be unassigned. This cannot be undone.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setRouteToDelete(null)}>
            Cancel
          </Button>
          <Button variant="danger" onClick={removeRoute} disabled={saving}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            Delete route
          </Button>
        </div>
      </Modal>

      {/* Delete stop confirm */}
      <Modal
        open={Boolean(stopToDelete)}
        onClose={() => setStopToDelete(null)}
        title="Delete stop"
        widthClass="max-w-md"
      >
        <p className="text-sm text-ink-2">
          Delete stop <span className="font-bold text-ink">{stopToDelete?.name}</span>? Students with
          this pick-up stop will need a new pass assignment.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setStopToDelete(null)}>
            Cancel
          </Button>
          <Button variant="danger" onClick={removeStop} disabled={saving}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            Delete stop
          </Button>
        </div>
      </Modal>
    </>
  );
}

export default function RoutesPage() {
  return (
    <AuthGuard allow="admin">
      <RoutesContent />
    </AuthGuard>
  );
}
