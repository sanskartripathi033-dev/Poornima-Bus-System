import {
  collection,
  doc,
  getDoc,
  getDocs,
  addDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  where,
  serverTimestamp,
  writeBatch,
  Timestamp,
  Unsubscribe,
  DocumentData,
} from 'firebase/firestore';
import { db } from './firebase';
import {
  Profile,
  Bus,
  BusRoute,
  BusStop,
  BusPass,
  LiveLocation,
  DailyAnnouncement,
  DailyDispatch,
  VerificationLog,
  UserRole,
  TripDirection,
} from './types';

// ── Converters ───────────────────────────────────────────────────────────────

export function toDate(value: unknown): Date | null {
  if (!value) return null;
  if (value instanceof Date) return value;
  if (value instanceof Timestamp) return value.toDate();
  if (typeof value === 'object' && value !== null && 'toDate' in value) {
    const fn = (value as { toDate?: () => Date }).toDate;
    if (typeof fn === 'function') return fn.call(value);
  }
  if (typeof value === 'string' || typeof value === 'number') {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  return null;
}

function nullableString(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null;
}

function mapProfile(id: string, data: DocumentData): Profile {
  return {
    id,
    full_name: data.full_name || data.name || 'Unnamed',
    email: data.email || '',
    role: (data.role as UserRole) || 'student',
    enrollment_no: nullableString(data.enrollment_no ?? data.studentId),
    department: nullableString(data.department),
    phone: nullableString(data.phone),
    avatar_url: nullableString(data.avatar_url),
    is_active: data.is_active !== false,
    created_at: toDate(data.created_at),
  };
}

function mapBus(id: string, data: DocumentData): Bus {
  return {
    id,
    bus_number: data.bus_number || '',
    registration_plate: data.registration_plate || '',
    capacity: typeof data.capacity === 'number' ? data.capacity : 0,
    status: data.status || 'inactive',
    assigned_driver_id: nullableString(data.assigned_driver_id),
    route_id: nullableString(data.route_id),
  };
}

function mapRoute(id: string, data: DocumentData): BusRoute {
  return {
    id,
    name: data.name || '',
    code: data.code || '',
    shift: data.shift || 'both',
    active_date: nullableString(data.active_date),
    notes: nullableString(data.notes),
  };
}

function mapStop(id: string, data: DocumentData): BusStop {
  return {
    id,
    route_id: data.route_id || '',
    name: data.name || '',
    sequence_order: typeof data.sequence_order === 'number' ? data.sequence_order : 1,
    latitude: typeof data.latitude === 'number' ? data.latitude : 0,
    longitude: typeof data.longitude === 'number' ? data.longitude : 0,
    scheduled_time: data.scheduled_time || '00:00',
  };
}

function mapPass(id: string, data: DocumentData): BusPass {
  return {
    id,
    student_id: data.student_id || '',
    bus_id: data.bus_id || '',
    route_id: data.route_id || '',
    pickup_stop_id: data.pickup_stop_id || '',
    pass_code: data.pass_code || '',
    validity_status: data.validity_status || 'pending',
    valid_from: data.valid_from || '',
    valid_until: data.valid_until || '',
    fee_paid: data.fee_paid === true,
    updated_at: toDate(data.updated_at),
  };
}

function mapLiveLocation(id: string, data: DocumentData): LiveLocation {
  return {
    bus_id: data.bus_id || id,
    driver_id: data.driver_id || '',
    latitude: typeof data.latitude === 'number' ? data.latitude : 0,
    longitude: typeof data.longitude === 'number' ? data.longitude : 0,
    speed_kmh: typeof data.speed_kmh === 'number' ? data.speed_kmh : 0,
    heading: typeof data.heading === 'number' ? data.heading : 0,
    is_sharing: data.is_sharing === true,
    trip_direction: (data.trip_direction as TripDirection) || 'to_campus',
    updated_at: toDate(data.updated_at),
  };
}

function mapAnnouncement(id: string, data: DocumentData): DailyAnnouncement {
  return {
    id,
    target_date: data.target_date || '',
    route_id: nullableString(data.route_id),
    bus_id: nullableString(data.bus_id),
    title: data.title || '',
    message: data.message || '',
    created_by: data.created_by || '',
    created_at: toDate(data.created_at),
  };
}

function mapDispatch(id: string, data: DocumentData): DailyDispatch {
  return {
    id,
    target_date: data.target_date || '',
    direction: (data.direction as TripDirection) || 'to_campus',
    route_id: data.route_id || '',
    bus_id: data.bus_id || '',
    note: nullableString(data.note),
    created_by: data.created_by || '',
    created_at: toDate(data.created_at),
  };
}

function mapVerificationLog(id: string, data: DocumentData): VerificationLog {
  return {
    id,
    pass_id: data.pass_id || '',
    checked_by: data.checked_by || '',
    result: data.result === 'eligible' ? 'eligible' : 'ineligible',
    reason: data.reason || '',
    checked_at: toDate(data.checked_at),
  };
}

// Safe snapshot listener with a one-time retry on errors.
function listen<T>(
  subscribe: (emit: (value: T) => void, fail: (error: unknown) => void) => Unsubscribe,
  callback: (value: T) => void
): Unsubscribe {
  let cancelled = false;
  let retryTimer: ReturnType<typeof setTimeout> | undefined;
  let inner: Unsubscribe | null = null;

  const start = () => {
    if (cancelled) return;
    inner = subscribe(
      (value) => {
        if (!cancelled) callback(value);
      },
      (error) => {
        console.error('Firestore listener error, retrying:', error);
        if (inner) inner();
        if (cancelled) return;
        retryTimer = setTimeout(start, 2500);
      }
    );
  };
  start();

  return () => {
    cancelled = true;
    if (retryTimer) clearTimeout(retryTimer);
    if (inner) inner();
  };
}

// ── Profiles ─────────────────────────────────────────────────────────────────

export function subscribeProfile(uid: string, callback: (profile: Profile | null) => void): Unsubscribe {
  return listen<Profile | null>(
    (emit, fail) =>
      onSnapshot(
        doc(db, 'profiles', uid),
        (snap) => emit(snap.exists() ? mapProfile(snap.id, snap.data()) : null),
        fail
      ),
    callback
  );
}

export async function getProfile(uid: string): Promise<Profile | null> {
  const snap = await getDoc(doc(db, 'profiles', uid));
  return snap.exists() ? mapProfile(snap.id, snap.data()) : null;
}

export function subscribeProfiles(callback: (profiles: Profile[]) => void): Unsubscribe {
  return listen<Profile[]>(
    (emit, fail) =>
      onSnapshot(
        collection(db, 'profiles'),
        (snap) => emit(snap.docs.map((d) => mapProfile(d.id, d.data()))),
        fail
      ),
    callback
  );
}

// Drivers can read student profiles (needed for the boarding pass check).
export function subscribeStudentProfiles(callback: (profiles: Profile[]) => void): Unsubscribe {
  return listen<Profile[]>(
    (emit, fail) =>
      onSnapshot(
        query(collection(db, 'profiles'), where('role', '==', 'student')),
        (snap) => emit(snap.docs.map((d) => mapProfile(d.id, d.data()))),
        fail
      ),
    callback
  );
}

export async function updateProfileFields(uid: string, data: Partial<Profile>) {
  const ref = doc(db, 'profiles', uid);
  const allowed: Record<string, unknown> = {};
  if (data.full_name !== undefined) allowed.full_name = data.full_name;
  if (data.phone !== undefined) allowed.phone = data.phone;
  if (data.department !== undefined) allowed.department = data.department;
  if (data.enrollment_no !== undefined) allowed.enrollment_no = data.enrollment_no;
  if (data.avatar_url !== undefined) allowed.avatar_url = data.avatar_url;
  return updateDoc(ref, allowed);
}

export async function updateProfileRole(uid: string, role: UserRole) {
  return updateDoc(doc(db, 'profiles', uid), { role });
}

export async function createProfileDoc(
  uid: string,
  data: {
    full_name: string;
    email: string;
    role: UserRole;
    enrollment_no: string | null;
    department: string | null;
    phone: string | null;
    avatar_url: string | null;
    is_active: boolean;
  }
) {
  return setDoc(doc(db, 'profiles', uid), {
    ...data,
    created_at: serverTimestamp(),
  });
}

// ── Authorized staff emails ─────────────────────────────────────────────────
// Doc ID is the lowercased email. Added in the Firebase console or by the
// admin user API. Only these emails can open the admin or driver console.

export type StaffRole = 'admin' | 'driver';

export interface AuthorizedStaff {
  email: string;
  role: StaffRole;
  is_active: boolean;
  name: string | null;
}

function mapAuthorizedStaff(email: string, data: DocumentData): AuthorizedStaff {
  return {
    email,
    role: data.role === 'admin' ? 'admin' : 'driver',
    is_active: data.is_active !== false,
    name: nullableString(data.name),
  };
}

export async function getAuthorizedStaff(email: string): Promise<AuthorizedStaff | null> {
  const id = email.trim().toLowerCase();
  if (!id) return null;
  const snap = await getDoc(doc(db, 'authorized_staff', id));
  if (!snap.exists()) return null;
  return mapAuthorizedStaff(snap.id, snap.data());
}

// ── Buses ────────────────────────────────────────────────────────────────────

export function subscribeBuses(callback: (buses: Bus[]) => void): Unsubscribe {
  return listen<Bus[]>(
    (emit, fail) =>
      onSnapshot(
        collection(db, 'buses'),
        (snap) => emit(snap.docs.map((d) => mapBus(d.id, d.data()))),
        fail
      ),
    callback
  );
}

export async function addBus(data: Omit<Bus, 'id'>) {
  return addDoc(collection(db, 'buses'), data);
}

export async function updateBus(id: string, data: Partial<Omit<Bus, 'id'>>) {
  return updateDoc(doc(db, 'buses', id), data);
}

export async function deleteBus(id: string) {
  return deleteDoc(doc(db, 'buses', id));
}

// ── Routes & stops ───────────────────────────────────────────────────────────

export function subscribeRoutes(callback: (routes: BusRoute[]) => void): Unsubscribe {
  return listen<BusRoute[]>(
    (emit, fail) =>
      onSnapshot(
        collection(db, 'routes'),
        (snap) => emit(snap.docs.map((d) => mapRoute(d.id, d.data()))),
        fail
      ),
    callback
  );
}

export async function addRoute(data: Omit<BusRoute, 'id'>) {
  return addDoc(collection(db, 'routes'), data);
}

export async function updateRoute(id: string, data: Partial<Omit<BusRoute, 'id'>>) {
  return updateDoc(doc(db, 'routes', id), data);
}

export async function deleteRouteCascade(routeId: string) {
  const stopsSnap = await getDocs(query(collection(db, 'stops'), where('route_id', '==', routeId)));
  const busesSnap = await getDocs(query(collection(db, 'buses'), where('route_id', '==', routeId)));
  const batch = writeBatch(db);
  stopsSnap.forEach((s) => batch.delete(s.ref));
  busesSnap.forEach((b) => batch.update(b.ref, { route_id: null }));
  batch.delete(doc(db, 'routes', routeId));
  await batch.commit();
}

export function subscribeStops(callback: (stops: BusStop[]) => void): Unsubscribe {
  return listen<BusStop[]>(
    (emit, fail) =>
      onSnapshot(
        collection(db, 'stops'),
        (snap) => emit(snap.docs.map((d) => mapStop(d.id, d.data()))),
        fail
      ),
    callback
  );
}

export async function addStop(data: Omit<BusStop, 'id'>) {
  return addDoc(collection(db, 'stops'), data);
}

export async function updateStop(id: string, data: Partial<Omit<BusStop, 'id'>>) {
  return updateDoc(doc(db, 'stops', id), data);
}

export async function deleteStop(id: string) {
  return deleteDoc(doc(db, 'stops', id));
}

export async function reorderStops(stops: BusStop[], orderedIds: string[]) {
  const batch = writeBatch(db);
  orderedIds.forEach((id, index) => {
    batch.update(doc(db, 'stops', id), { sequence_order: index + 1 });
  });
  await batch.commit();
  return stops;
}

// ── Passes ───────────────────────────────────────────────────────────────────

export function subscribeAllPasses(callback: (passes: BusPass[]) => void): Unsubscribe {
  return listen<BusPass[]>(
    (emit, fail) =>
      onSnapshot(
        collection(db, 'bus_passes'),
        (snap) => emit(snap.docs.map((d) => mapPass(d.id, d.data()))),
        fail
      ),
    callback
  );
}

export function subscribePassesByStudent(studentId: string, callback: (passes: BusPass[]) => void): Unsubscribe {
  return listen<BusPass[]>(
    (emit, fail) =>
      onSnapshot(
        query(collection(db, 'bus_passes'), where('student_id', '==', studentId)),
        (snap) => emit(snap.docs.map((d) => mapPass(d.id, d.data()))),
        fail
      ),
    callback
  );
}

export function subscribePassesByBus(busId: string, callback: (passes: BusPass[]) => void): Unsubscribe {
  return listen<BusPass[]>(
    (emit, fail) =>
      onSnapshot(
        query(collection(db, 'bus_passes'), where('bus_id', '==', busId)),
        (snap) => emit(snap.docs.map((d) => mapPass(d.id, d.data()))),
        fail
      ),
    callback
  );
}

export async function addPass(data: Omit<BusPass, 'id' | 'updated_at'>) {
  return addDoc(collection(db, 'bus_passes'), { ...data, updated_at: serverTimestamp() });
}

export async function updatePass(id: string, data: Partial<Omit<BusPass, 'id' | 'updated_at'>>) {
  return updateDoc(doc(db, 'bus_passes', id), { ...data, updated_at: serverTimestamp() });
}

export async function deletePass(id: string) {
  return deleteDoc(doc(db, 'bus_passes', id));
}

// ── Live locations ───────────────────────────────────────────────────────────

export function subscribeLiveLocations(callback: (locations: LiveLocation[]) => void): Unsubscribe {
  return listen<LiveLocation[]>(
    (emit, fail) =>
      onSnapshot(
        collection(db, 'live_locations'),
        (snap) => emit(snap.docs.map((d) => mapLiveLocation(d.id, d.data()))),
        fail
      ),
    callback
  );
}

export function subscribeLiveLocation(busId: string, callback: (location: LiveLocation | null) => void): Unsubscribe {
  return listen<LiveLocation | null>(
    (emit, fail) =>
      onSnapshot(
        doc(db, 'live_locations', busId),
        (snap) => emit(snap.exists() ? mapLiveLocation(snap.id, snap.data()) : null),
        fail
      ),
    callback
  );
}

export async function upsertLiveLocation(
  busId: string,
  data: Omit<LiveLocation, 'bus_id' | 'updated_at'>
) {
  return setDoc(
    doc(db, 'live_locations', busId),
    {
      bus_id: busId,
      ...data,
      updated_at: serverTimestamp(),
    },
    { merge: true }
  );
}

export async function stopSharingLocation(busId: string, driverId: string, tripDirection: TripDirection) {
  return setDoc(
    doc(db, 'live_locations', busId),
    {
      bus_id: busId,
      driver_id: driverId,
      is_sharing: false,
      trip_direction: tripDirection,
      updated_at: serverTimestamp(),
    },
    { merge: true }
  );
}

// ── Daily announcements ──────────────────────────────────────────────────────

export function subscribeAnnouncementsForDate(date: string, callback: (items: DailyAnnouncement[]) => void): Unsubscribe {
  return listen<DailyAnnouncement[]>(
    (emit, fail) =>
      onSnapshot(
        query(collection(db, 'daily_announcements'), where('target_date', '==', date)),
        (snap) => emit(snap.docs.map((d) => mapAnnouncement(d.id, d.data()))),
        fail
      ),
    callback
  );
}

export function subscribeAllAnnouncements(callback: (items: DailyAnnouncement[]) => void): Unsubscribe {
  return listen<DailyAnnouncement[]>(
    (emit, fail) =>
      onSnapshot(
        collection(db, 'daily_announcements'),
        (snap) => emit(snap.docs.map((d) => mapAnnouncement(d.id, d.data()))),
        fail
      ),
    callback
  );
}

export async function addAnnouncement(data: Omit<DailyAnnouncement, 'id' | 'created_at'>) {
  return addDoc(collection(db, 'daily_announcements'), { ...data, created_at: serverTimestamp() });
}

export async function deleteAnnouncement(id: string) {
  return deleteDoc(doc(db, 'daily_announcements', id));
}

// ── Daily dispatch ───────────────────────────────────────────────────────────

export function dispatchDocId(date: string, routeId: string, direction: TripDirection) {
  return `${date}_${routeId}_${direction}`;
}

export function subscribeDispatchesForDate(date: string, callback: (items: DailyDispatch[]) => void): Unsubscribe {
  return listen<DailyDispatch[]>(
    (emit, fail) =>
      onSnapshot(
        query(collection(db, 'daily_dispatches'), where('target_date', '==', date)),
        (snap) => emit(snap.docs.map((d) => mapDispatch(d.id, d.data()))),
        fail
      ),
    callback
  );
}

export function subscribeAllDispatches(callback: (items: DailyDispatch[]) => void): Unsubscribe {
  return listen<DailyDispatch[]>(
    (emit, fail) =>
      onSnapshot(
        collection(db, 'daily_dispatches'),
        (snap) => emit(snap.docs.map((d) => mapDispatch(d.id, d.data()))),
        fail
      ),
    callback
  );
}

export async function upsertDispatch(data: Omit<DailyDispatch, 'id' | 'created_at'>) {
  const id = dispatchDocId(data.target_date, data.route_id, data.direction);
  return setDoc(
    doc(db, 'daily_dispatches', id),
    { ...data, created_at: serverTimestamp() },
    { merge: true }
  );
}

export async function deleteDispatch(id: string) {
  return deleteDoc(doc(db, 'daily_dispatches', id));
}

// ── Verification logs ────────────────────────────────────────────────────────

export function subscribeAllVerificationLogs(callback: (logs: VerificationLog[]) => void): Unsubscribe {
  return listen<VerificationLog[]>(
    (emit, fail) =>
      onSnapshot(
        collection(db, 'verification_logs'),
        (snap) => emit(snap.docs.map((d) => mapVerificationLog(d.id, d.data()))),
        fail
      ),
    callback
  );
}

export function subscribeVerificationLogsByChecker(
  uid: string,
  callback: (logs: VerificationLog[]) => void
): Unsubscribe {
  return listen<VerificationLog[]>(
    (emit, fail) =>
      onSnapshot(
        query(collection(db, 'verification_logs'), where('checked_by', '==', uid)),
        (snap) => emit(snap.docs.map((d) => mapVerificationLog(d.id, d.data()))),
        fail
      ),
    callback
  );
}

export async function addVerificationLog(data: Omit<VerificationLog, 'id' | 'checked_at'>) {
  return addDoc(collection(db, 'verification_logs'), { ...data, checked_at: serverTimestamp() });
}

export async function changePassStatusWithAudit(params: {
  passId: string;
  checkedBy: string;
  newStatus: BusPass['validity_status'];
  reason: string;
}) {
  const { passId, checkedBy, newStatus, reason } = params;
  const batch = writeBatch(db);
  batch.update(doc(db, 'bus_passes', passId), {
    validity_status: newStatus,
    updated_at: serverTimestamp(),
  });
  const logRef = doc(collection(db, 'verification_logs'));
  batch.set(logRef, {
    pass_id: passId,
    checked_by: checkedBy,
    result: newStatus === 'eligible' ? 'eligible' : 'ineligible',
    reason,
    checked_at: serverTimestamp(),
  });
  await batch.commit();
}
