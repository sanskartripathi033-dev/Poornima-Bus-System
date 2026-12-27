// Domain types for PU DigiBus (Firebase Auth + Firestore).
// Collection: profiles, buses, routes, stops, bus_passes, live_locations,
// daily_announcements, verification_logs, daily_dispatches.

export type UserRole = 'admin' | 'driver' | 'student';

export interface Profile {
  id: string;
  full_name: string;
  email: string;
  role: UserRole;
  enrollment_no: string | null;
  department: string | null;
  phone: string | null;
  avatar_url: string | null;
  is_active: boolean;
  created_at: Date | null;
}

export type BusStatus = 'active' | 'maintenance' | 'inactive';

export interface Bus {
  id: string;
  bus_number: string;
  registration_plate: string;
  capacity: number;
  status: BusStatus;
  assigned_driver_id: string | null;
  route_id: string | null;
}

export type RouteShift = 'morning_pickup' | 'evening_drop' | 'both';

export interface BusRoute {
  id: string;
  name: string;
  code: string;
  shift: RouteShift;
  active_date: string | null;
  notes: string | null;
}

export interface BusStop {
  id: string;
  route_id: string;
  name: string;
  sequence_order: number;
  latitude: number;
  longitude: number;
  scheduled_time: string; // HH:mm (24h)
}

export type ValidityStatus = 'eligible' | 'expired' | 'suspended' | 'pending';

export interface BusPass {
  id: string;
  student_id: string;
  bus_id: string;
  route_id: string;
  pickup_stop_id: string;
  pass_code: string;
  validity_status: ValidityStatus;
  valid_from: string; // YYYY-MM-DD
  valid_until: string; // YYYY-MM-DD
  fee_paid: boolean;
  updated_at: Date | null;
}

export type TripDirection = 'to_campus' | 'from_campus';

export interface LiveLocation {
  bus_id: string;
  driver_id: string;
  latitude: number;
  longitude: number;
  speed_kmh: number;
  heading: number;
  is_sharing: boolean;
  trip_direction: TripDirection;
  updated_at: Date | null;
}

export interface DailyAnnouncement {
  id: string;
  target_date: string; // YYYY-MM-DD
  route_id: string | null;
  bus_id: string | null;
  title: string;
  message: string;
  created_by: string;
  created_at: Date | null;
}

export interface DailyDispatch {
  id: string;
  target_date: string; // YYYY-MM-DD
  direction: TripDirection;
  route_id: string;
  bus_id: string;
  note: string | null;
  created_by: string;
  created_at: Date | null;
}

export interface VerificationLog {
  id: string;
  pass_id: string;
  checked_by: string;
  result: 'eligible' | 'ineligible';
  reason: string;
  checked_at: Date | null;
}

export const ROLE_HOME: Record<UserRole, string> = {
  admin: '/admin',
  driver: '/driver',
  student: '/student',
};

export const DIRECTION_LABEL: Record<TripDirection, string> = {
  to_campus: 'Morning pick-up · Going to campus',
  from_campus: 'Evening drop · Coming from campus',
};

export const DIRECTION_SHORT: Record<TripDirection, string> = {
  to_campus: 'Going to campus',
  from_campus: 'Coming from campus',
};

export const VALIDITY_LABEL: Record<ValidityStatus, string> = {
  eligible: 'ELIGIBLE',
  expired: 'EXPIRED',
  suspended: 'SUSPENDED',
  pending: 'PENDING',
};

export function todayISO(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}
