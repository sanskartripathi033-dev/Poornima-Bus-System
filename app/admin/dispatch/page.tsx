'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  CalendarClock,
  Loader2,
  Megaphone,
  Plus,
  Send,
  Trash2,
} from 'lucide-react';
import AuthGuard from '@/components/AuthGuard';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  SectionHeader,
  Select,
  Textarea,
} from '@/components/ui';
import { ToastView, errorText, useToast } from '@/components/Toast';
import { useAuth } from '@/context/AuthContext';
import {
  addAnnouncement,
  deleteAnnouncement,
  deleteDispatch,
  subscribeAnnouncementsForDate,
  subscribeBuses,
  subscribeDispatchesForDate,
  subscribeRoutes,
  upsertDispatch,
} from '@/lib/firestore';
import {
  Bus,
  BusRoute,
  DailyAnnouncement,
  DailyDispatch,
  TripDirection,
  DIRECTION_LABEL,
  todayISO,
} from '@/lib/types';
import { announcementSchema, dispatchSchema, zodErrorMap } from '@/lib/validation';

function DispatchContent() {
  const { profile } = useAuth();
  const { toast, show, clear } = useToast();
  const [date, setDate] = useState(todayISO());
  const [routes, setRoutes] = useState<BusRoute[]>([]);
  const [buses, setBuses] = useState<Bus[]>([]);
  const [dispatches, setDispatches] = useState<DailyDispatch[]>([]);
  const [announcements, setAnnouncements] = useState<DailyAnnouncement[]>([]);
  const [saving, setSaving] = useState(false);

  const [dispatchForm, setDispatchForm] = useState<{
    direction: TripDirection;
    route_id: string;
    bus_id: string;
    note: string;
  }>({ direction: 'to_campus', route_id: '', bus_id: '', note: '' });
  const [dispatchErrors, setDispatchErrors] = useState<Record<string, string>>({});

  const [annForm, setAnnForm] = useState({
    title: '',
    message: '',
    route_id: '',
    bus_id: '',
  });
  const [annErrors, setAnnErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    const unsubs = [
      subscribeRoutes(setRoutes),
      subscribeBuses(setBuses),
      subscribeDispatchesForDate(date, setDispatches),
      subscribeAnnouncementsForDate(date, setAnnouncements),
    ];
    return () => unsubs.forEach((u) => u());
  }, [date]);

  const routeLabel = (id: string | null) => {
    if (!id) return 'All routes';
    const r = routes.find((x) => x.id === id);
    return r ? `${r.code} · ${r.name}` : 'Unknown route';
  };
  const busLabel = (id: string | null) => {
    if (!id) return 'All buses';
    const b = buses.find((x) => x.id === id);
    return b ? `${b.bus_number} · ${b.registration_plate}` : 'Unknown bus';
  };

  const publishDispatch = async () => {
    if (!profile) return;
    const parsed = dispatchSchema.safeParse({
      target_date: date,
      direction: dispatchForm.direction,
      route_id: dispatchForm.route_id,
      bus_id: dispatchForm.bus_id,
      note: dispatchForm.note.trim() || null,
    });
    if (!parsed.success) {
      setDispatchErrors(zodErrorMap(parsed.error));
      return;
    }
    setDispatchErrors({});
    setSaving(true);
    try {
      await upsertDispatch({ ...parsed.data, created_by: profile.id });
      show('Dispatch assignment published.');
      setDispatchForm({ ...dispatchForm, note: '' });
    } catch (err) {
      show(errorText(err), 'bad');
    }
    setSaving(false);
  };

  const removeDispatch = async (item: DailyDispatch) => {
    try {
      await deleteDispatch(item.id);
      show('Dispatch assignment removed.');
    } catch (err) {
      show(errorText(err), 'bad');
    }
  };

  const publishAnnouncement = async () => {
    if (!profile) return;
    const parsed = announcementSchema.safeParse({
      target_date: date,
      route_id: annForm.route_id || null,
      bus_id: annForm.bus_id || null,
      title: annForm.title,
      message: annForm.message,
    });
    if (!parsed.success) {
      setAnnErrors(zodErrorMap(parsed.error));
      return;
    }
    setAnnErrors({});
    setSaving(true);
    try {
      await addAnnouncement({ ...parsed.data, created_by: profile.id });
      show('Daily service notice published.');
      setAnnForm({ title: '', message: '', route_id: '', bus_id: '' });
    } catch (err) {
      show(errorText(err), 'bad');
    }
    setSaving(false);
  };

  const removeAnnouncement = async (id: string) => {
    try {
      await deleteAnnouncement(id);
      show('Announcement removed.');
    } catch (err) {
      show(errorText(err), 'bad');
    }
  };

  const byDirection = useMemo(
    () => ({
      to_campus: dispatches.filter((d) => d.direction === 'to_campus'),
      from_campus: dispatches.filter((d) => d.direction === 'from_campus'),
    }),
    [dispatches]
  );

  const sortedAnnouncements = useMemo(
    () =>
      announcements
        .slice()
        .sort((a, b) => (b.created_at?.getTime() || 0) - (a.created_at?.getTime() || 0)),
    [announcements]
  );

  const routeBuses = dispatchForm.route_id
    ? buses.filter((b) => b.route_id === dispatchForm.route_id)
    : buses;

  return (
    <>
      <ToastView toast={toast} onClose={clear} />
      <SectionHeader
        eyebrow="Daily operations"
        title="Daily dispatch board"
        description="Assign the morning pick-up and evening drop buses for each route, and publish service notices."
        actions={
          <div className="flex items-center gap-2">
            <label htmlFor="dispatch_date" className="num text-[10px] font-bold uppercase tracking-[0.12em] text-off">
              Date
            </label>
            <Input
              id="dispatch_date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value || todayISO())}
              className="w-auto"
            />
          </div>
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Dispatch form */}
        <Card className="lg:col-span-1">
          <div className="border-b border-line px-5 py-3.5">
            <p className="num text-[10px] font-bold uppercase tracking-[0.12em] text-off">Assignment</p>
            <h2 className="text-sm font-bold text-ink">Add or update a bus</h2>
          </div>
          <div className="space-y-4 p-5">
            <Field label="Trip direction" htmlFor="dispatch_direction" error={dispatchErrors.direction}>
              <Select
                id="dispatch_direction"
                value={dispatchForm.direction}
                onChange={(e) =>
                  setDispatchForm({ ...dispatchForm, direction: e.target.value as TripDirection })
                }
              >
                {(Object.keys(DIRECTION_LABEL) as TripDirection[]).map((dir) => (
                  <option key={dir} value={dir}>
                    {DIRECTION_LABEL[dir]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Route" htmlFor="dispatch_route" error={dispatchErrors.route_id}>
              <Select
                id="dispatch_route"
                value={dispatchForm.route_id}
                onChange={(e) => {
                  const routeId = e.target.value;
                  const match = buses.find((b) => b.route_id === routeId);
                  setDispatchForm({
                    ...dispatchForm,
                    route_id: routeId,
                    bus_id: match?.id || dispatchForm.bus_id,
                  });
                }}
              >
                <option value="">Select route...</option>
                {routes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.code} · {r.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Bus" htmlFor="dispatch_bus" error={dispatchErrors.bus_id}>
              <Select
                id="dispatch_bus"
                value={dispatchForm.bus_id}
                onChange={(e) => setDispatchForm({ ...dispatchForm, bus_id: e.target.value })}
              >
                <option value="">Select bus...</option>
                {routeBuses.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.bus_number} · {b.registration_plate}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Note (optional)" htmlFor="dispatch_note" error={dispatchErrors.note}>
              <Input
                id="dispatch_note"
                value={dispatchForm.note}
                onChange={(e) => setDispatchForm({ ...dispatchForm, note: e.target.value })}
                placeholder="Substitution, delay, gate change..."
              />
            </Field>
            <Button onClick={publishDispatch} disabled={saving} className="w-full">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              Publish assignment
            </Button>
            <p className="text-[11px] leading-relaxed text-off">
              Publishing the same route and direction again updates the existing assignment for this
              date.
            </p>
          </div>
        </Card>

        {/* Dispatch list */}
        <div className="space-y-4 lg:col-span-2">
          {(['to_campus', 'from_campus'] as TripDirection[]).map((dir) => (
            <Card key={dir}>
              <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
                <div>
                  <p className="num text-[10px] font-bold uppercase tracking-[0.12em] text-off">
                    {date}
                  </p>
                  <h2 className="text-sm font-bold text-ink">{DIRECTION_LABEL[dir]}</h2>
                </div>
                <Badge tone={byDirection[dir].length ? 'ok' : 'off'}>
                  {byDirection[dir].length} assigned
                </Badge>
              </div>
              {byDirection[dir].length === 0 ? (
                <div className="p-4">
                  <EmptyState
                    icon={<CalendarClock className="h-5 w-5" />}
                    title="No buses assigned"
                    description="Use the assignment form to publish a bus for this direction."
                  />
                </div>
              ) : (
                <ul className="divide-y divide-line">
                  {byDirection[dir].map((item) => (
                    <li key={item.id} className="flex items-start justify-between gap-3 px-5 py-3.5">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-ink">{routeLabel(item.route_id)}</p>
                        <p className="num mt-0.5 text-xs text-ink-2">{busLabel(item.bus_id)}</p>
                        {item.note && <p className="mt-1 text-xs text-ink-2">{item.note}</p>}
                      </div>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => removeDispatch(item)}
                        title="Remove assignment"
                      >
                        <Trash2 className="h-3.5 w-3.5 text-bad" />
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          ))}
        </div>
      </div>

      {/* Announcements */}
      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card>
          <div className="border-b border-line px-5 py-3.5">
            <p className="num text-[10px] font-bold uppercase tracking-[0.12em] text-off">Service notice</p>
            <h2 className="text-sm font-bold text-ink">Publish daily announcement</h2>
          </div>
          <div className="space-y-4 p-5">
            <Field label="Title" htmlFor="ann_title" error={annErrors.title}>
              <Input
                id="ann_title"
                value={annForm.title}
                onChange={(e) => setAnnForm({ ...annForm, title: e.target.value })}
                placeholder="Route N1: stop change"
              />
            </Field>
            <Field label="Message" htmlFor="ann_message" error={annErrors.message}>
              <Textarea
                id="ann_message"
                value={annForm.message}
                onChange={(e) => setAnnForm({ ...annForm, message: e.target.value })}
                placeholder="Tell students what changed and what to do."
              />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Route" htmlFor="ann_route" error={annErrors.route_id}>
                <Select
                  id="ann_route"
                  value={annForm.route_id}
                  onChange={(e) => setAnnForm({ ...annForm, route_id: e.target.value })}
                >
                  <option value="">All routes</option>
                  {routes.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.code}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Bus" htmlFor="ann_bus" error={annErrors.bus_id}>
                <Select
                  id="ann_bus"
                  value={annForm.bus_id}
                  onChange={(e) => setAnnForm({ ...annForm, bus_id: e.target.value })}
                >
                  <option value="">All buses</option>
                  {buses.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.bus_number}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
            <Button onClick={publishAnnouncement} disabled={saving} className="w-full">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              Publish notice
            </Button>
          </div>
        </Card>

        <Card className="lg:col-span-2">
          <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
            <div>
              <p className="num text-[10px] font-bold uppercase tracking-[0.12em] text-off">{date}</p>
              <h2 className="text-sm font-bold text-ink">Daily service notices</h2>
            </div>
            <Badge tone={sortedAnnouncements.length ? 'neutral' : 'off'}>
              {sortedAnnouncements.length} notice{sortedAnnouncements.length === 1 ? '' : 's'}
            </Badge>
          </div>
          {sortedAnnouncements.length === 0 ? (
            <div className="p-5">
              <EmptyState
                icon={<Megaphone className="h-6 w-6" />}
                title="No notices for this date"
                description="Published notices appear on student briefing screens."
              />
            </div>
          ) : (
            <ul className="divide-y divide-line">
              {sortedAnnouncements.map((ann) => (
                <li key={ann.id} className="flex items-start justify-between gap-3 px-5 py-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-bold text-ink">{ann.title}</p>
                      <Badge tone="neutral">{ann.route_id ? routeLabel(ann.route_id) : 'All routes'}</Badge>
                      {ann.bus_id && <Badge tone="neutral">{busLabel(ann.bus_id)}</Badge>}
                    </div>
                    <p className="mt-1.5 text-sm text-ink-2">{ann.message}</p>
                  </div>
                  <Button size="sm" variant="secondary" onClick={() => removeAnnouncement(ann.id)}>
                    <Trash2 className="h-3.5 w-3.5 text-bad" />
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}

export default function DispatchPage() {
  return (
    <AuthGuard allow="admin">
      <DispatchContent />
    </AuthGuard>
  );
}
