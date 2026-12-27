/**
 * Seed PU DigiBus demo data into Firestore + Firebase Auth.
 *
 * Usage:
 *   npm run seed
 *
 * Requires serviceAccountKey.json in the project root (or
 * GOOGLE_APPLICATION_CREDENTIALS pointing to a service account file).
 *
 * Creates:
 *   - 1 admin, 2 drivers, 5 students
 *   - authorized_staff allowlist entries for the admin and drivers
 *   - 2 routes with ordered stops, 2 buses
 *   - bus passes (eligible, expired, suspended, pending)
 *   - today's dispatch board, daily announcements, sample verification log
 *   - live location records (one sharing, one stale/offline)
 *
 * All accounts use the password Demo@1234 and are email-verified so
 * end-to-end testing works immediately. Safe to run again: fixed IDs are
 * overwritten.
 */
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { cert, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue, Timestamp } from 'firebase-admin/firestore';

const DEMO_PASSWORD = 'Demo@1234';

const keyPath =
  process.env.GOOGLE_APPLICATION_CREDENTIALS ||
  path.join(process.cwd(), 'serviceAccountKey.json');

if (!existsSync(keyPath)) {
  console.error(`Service account key not found: ${keyPath}`);
  process.exit(1);
}

const serviceAccount = JSON.parse(readFileSync(keyPath, 'utf8'));
initializeApp({ credential: cert(serviceAccount), projectId: serviceAccount.project_id });

const auth = getAuth();
const db = getFirestore();

function localDateISO(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

const today = localDateISO();

interface SeedUser {
  uid: string;
  email: string;
  full_name: string;
  role: 'admin' | 'driver' | 'student';
  enrollment_no: string | null;
  department: string | null;
  phone: string | null;
}

const users: SeedUser[] = [
  {
    uid: 'seed-admin',
    email: 'admin@poornima.edu.in',
    full_name: 'Meera Kulkarni',
    role: 'admin',
    enrollment_no: null,
    department: 'Transport Office',
    phone: '+91 98290 10001',
  },
  {
    uid: 'seed-driver-1',
    email: 'driver1@poornima.edu.in',
    full_name: 'Ramesh Kumar',
    role: 'driver',
    enrollment_no: null,
    department: 'Transport · North Fleet',
    phone: '+91 98290 20001',
  },
  {
    uid: 'seed-driver-2',
    email: 'driver2@poornima.edu.in',
    full_name: 'Suresh Sharma',
    role: 'driver',
    enrollment_no: null,
    department: 'Transport · South Fleet',
    phone: '+91 98290 20002',
  },
  {
    uid: 'seed-student-1',
    email: 'student1@poornima.edu.in',
    full_name: 'Aarav Mehta',
    role: 'student',
    enrollment_no: 'PU22BTECH1001',
    department: 'Computer Science',
    phone: '+91 98290 30001',
  },
  {
    uid: 'seed-student-2',
    email: 'student2@poornima.edu.in',
    full_name: 'Diya Sharma',
    role: 'student',
    enrollment_no: 'PU22BTECH1002',
    department: 'Electronics',
    phone: '+91 98290 30002',
  },
  {
    uid: 'seed-student-3',
    email: 'student3@poornima.edu.in',
    full_name: 'Kabir Singh',
    role: 'student',
    enrollment_no: 'PU23BBA1003',
    department: 'Business Administration',
    phone: '+91 98290 30003',
  },
  {
    uid: 'seed-student-4',
    email: 'student4@poornima.edu.in',
    full_name: 'Ananya Rao',
    role: 'student',
    enrollment_no: 'PU22MCA1004',
    department: 'Computer Applications',
    phone: '+91 98290 30004',
  },
  {
    uid: 'seed-student-5',
    email: 'student5@poornima.edu.in',
    full_name: 'Rohan Verma',
    role: 'student',
    enrollment_no: 'PU24BTECH1005',
    department: 'Mechanical Engineering',
    phone: '+91 98290 30005',
  },
];

const routes = [
  {
    id: 'route-north',
    name: 'North Corridor · Jagatpura Line',
    code: 'N1',
    shift: 'both',
    active_date: today,
    notes: 'Morning pick-up 07:10–08:05 · Evening drop 17:10',
  },
  {
    id: 'route-south',
    name: 'South Corridor · Sitapura Line',
    code: 'S1',
    shift: 'both',
    active_date: today,
    notes: 'Morning pick-up 07:05–08:05 · Evening drop 17:15',
  },
];

const stops = [
  { id: 'stop-n1', route_id: 'route-north', name: 'Jagatpura Gate', sequence_order: 1, latitude: 26.8322, longitude: 75.7593, scheduled_time: '07:10' },
  { id: 'stop-n2', route_id: 'route-north', name: 'Malviya Nagar', sequence_order: 2, latitude: 26.8439, longitude: 75.8122, scheduled_time: '07:25' },
  { id: 'stop-n3', route_id: 'route-north', name: 'Tonk Road Crossing', sequence_order: 3, latitude: 26.855, longitude: 75.79, scheduled_time: '07:38' },
  { id: 'stop-n4', route_id: 'route-north', name: 'Gandhi Nagar', sequence_order: 4, latitude: 26.8618, longitude: 75.7702, scheduled_time: '07:50' },
  { id: 'stop-n5', route_id: 'route-north', name: 'Poornima University Campus', sequence_order: 5, latitude: 26.8467, longitude: 75.748, scheduled_time: '08:05' },
  { id: 'stop-s1', route_id: 'route-south', name: 'Sitapura Industrial Area', sequence_order: 1, latitude: 26.789, longitude: 75.823, scheduled_time: '07:05' },
  { id: 'stop-s2', route_id: 'route-south', name: 'Pratap Nagar', sequence_order: 2, latitude: 26.802, longitude: 75.841, scheduled_time: '07:18' },
  { id: 'stop-s3', route_id: 'route-south', name: 'Sanganer', sequence_order: 3, latitude: 26.815, longitude: 75.803, scheduled_time: '07:32' },
  { id: 'stop-s4', route_id: 'route-south', name: 'Mansarovar', sequence_order: 4, latitude: 26.829, longitude: 75.768, scheduled_time: '07:45' },
  { id: 'stop-s5', route_id: 'route-south', name: 'Poornima University Campus', sequence_order: 5, latitude: 26.8467, longitude: 75.748, scheduled_time: '08:05' },
];

const buses = [
  {
    id: 'bus-01',
    bus_number: 'PU-01',
    registration_plate: 'RJ14 PB 1201',
    capacity: 45,
    status: 'active',
    assigned_driver_id: 'seed-driver-1',
    route_id: 'route-north',
  },
  {
    id: 'bus-02',
    bus_number: 'PU-02',
    registration_plate: 'RJ14 PB 1202',
    capacity: 45,
    status: 'active',
    assigned_driver_id: 'seed-driver-2',
    route_id: 'route-south',
  },
];

const passes = [
  {
    id: 'pass-01',
    student_id: 'seed-student-1',
    bus_id: 'bus-01',
    route_id: 'route-north',
    pickup_stop_id: 'stop-n1',
    pass_code: 'PU-2026-1001',
    validity_status: 'eligible',
    valid_from: '2026-07-01',
    valid_until: '2027-05-31',
    fee_paid: true,
  },
  {
    id: 'pass-02',
    student_id: 'seed-student-2',
    bus_id: 'bus-02',
    route_id: 'route-south',
    pickup_stop_id: 'stop-s2',
    pass_code: 'PU-2026-1002',
    validity_status: 'eligible',
    valid_from: '2026-07-01',
    valid_until: '2027-05-31',
    fee_paid: true,
  },
  {
    id: 'pass-03',
    student_id: 'seed-student-3',
    bus_id: 'bus-01',
    route_id: 'route-north',
    pickup_stop_id: 'stop-n2',
    pass_code: 'PU-2026-1003',
    validity_status: 'expired',
    valid_from: '2025-07-01',
    valid_until: '2026-06-30',
    fee_paid: false,
  },
  {
    id: 'pass-04',
    student_id: 'seed-student-4',
    bus_id: 'bus-01',
    route_id: 'route-north',
    pickup_stop_id: 'stop-n3',
    pass_code: 'PU-2026-1004',
    validity_status: 'suspended',
    valid_from: '2026-07-01',
    valid_until: '2027-05-31',
    fee_paid: true,
  },
  {
    id: 'pass-05',
    student_id: 'seed-student-5',
    bus_id: 'bus-02',
    route_id: 'route-south',
    pickup_stop_id: 'stop-s4',
    pass_code: 'PU-2026-1005',
    validity_status: 'pending',
    valid_from: '2026-07-01',
    valid_until: '2027-05-31',
    fee_paid: false,
  },
];

async function upsertAuthUser(user: SeedUser) {
  try {
    await auth.getUser(user.uid);
    await auth.updateUser(user.uid, {
      email: user.email,
      password: DEMO_PASSWORD,
      emailVerified: true,
      displayName: user.full_name,
      disabled: false,
    });
  } catch (error) {
    const code = (error as { code?: string }).code;
    if (code !== 'auth/user-not-found') {
      if (code === 'auth/email-already-exists') {
        throw new Error(`Email ${user.email} is already used by another Firebase Auth account.`);
      }
      throw error;
    }
    await auth.createUser({
      uid: user.uid,
      email: user.email,
      password: DEMO_PASSWORD,
      emailVerified: true,
      displayName: user.full_name,
    });
  }
}

async function run() {
  console.log(`Seeding Firebase project: ${serviceAccount.project_id}`);
  console.log(`Target date: ${today}`);

  for (const user of users) {
    await upsertAuthUser(user);
    await db.collection('profiles').doc(user.uid).set({
      full_name: user.full_name,
      email: user.email,
      role: user.role,
      enrollment_no: user.enrollment_no,
      department: user.department,
      phone: user.phone,
      avatar_url: null,
      is_active: true,
      created_at: FieldValue.serverTimestamp(),
    });
  }
  console.log(`Users: ${users.length} (password: ${DEMO_PASSWORD})`);

  const authorizedStaff = users.filter((u) => u.role === 'admin' || u.role === 'driver');
  for (const user of authorizedStaff) {
    await db.collection('authorized_staff').doc(user.email.toLowerCase()).set({
      role: user.role,
      is_active: true,
      name: user.full_name,
      added_at: FieldValue.serverTimestamp(),
    });
  }
  console.log(`Authorized staff emails: ${authorizedStaff.length}`);

  for (const route of routes) {
    await db.collection('routes').doc(route.id).set(route);
  }
  for (const stop of stops) {
    await db.collection('stops').doc(stop.id).set(stop);
  }
  console.log(`Routes: ${routes.length}, stops: ${stops.length}`);

  for (const bus of buses) {
    await db.collection('buses').doc(bus.id).set(bus);
  }
  console.log(`Buses: ${buses.length}`);

  for (const pass of passes) {
    await db.collection('bus_passes').doc(pass.id).set({
      ...pass,
      updated_at: FieldValue.serverTimestamp(),
    });
  }
  console.log(`Bus passes: ${passes.length}`);

  const dispatches = [
    {
      id: `${today}_route-north_to_campus`,
      target_date: today,
      direction: 'to_campus',
      route_id: 'route-north',
      bus_id: 'bus-01',
      note: 'Regular morning pick-up',
    },
    {
      id: `${today}_route-north_from_campus`,
      target_date: today,
      direction: 'from_campus',
      route_id: 'route-north',
      bus_id: 'bus-01',
      note: 'Evening drop leaves campus at 17:10',
    },
    {
      id: `${today}_route-south_to_campus`,
      target_date: today,
      direction: 'to_campus',
      route_id: 'route-south',
      bus_id: 'bus-02',
      note: 'Regular morning pick-up',
    },
    {
      id: `${today}_route-south_from_campus`,
      target_date: today,
      direction: 'from_campus',
      route_id: 'route-south',
      bus_id: 'bus-02',
      note: 'Evening drop leaves campus at 17:15',
    },
  ];
  for (const d of dispatches) {
    await db.collection('daily_dispatches').doc(d.id).set({
      ...d,
      created_by: 'seed-admin',
      created_at: FieldValue.serverTimestamp(),
    });
  }
  console.log(`Daily dispatches: ${dispatches.length}`);

  const announcements = [
    {
      id: 'ann-1',
      target_date: today,
      route_id: null,
      bus_id: null,
      title: 'Morning service runs as scheduled',
      message: 'All morning pick-up buses leave their first stop on time. Carry your digital or physical bus pass.',
    },
    {
      id: 'ann-2',
      target_date: today,
      route_id: 'route-north',
      bus_id: 'bus-01',
      title: 'Route N1: Gandhi Nagar stop moved 50 m ahead',
      message: 'Road work near Gandhi Nagar. Board from the temporary stop near the petrol pump.',
    },
  ];
  for (const a of announcements) {
    await db.collection('daily_announcements').doc(a.id).set({
      ...a,
      created_by: 'seed-admin',
      created_at: FieldValue.serverTimestamp(),
    });
  }
  console.log(`Announcements: ${announcements.length}`);

  const tenMinutesAgo = Timestamp.fromDate(new Date(Date.now() - 10 * 60 * 1000));
  await db.collection('live_locations').doc('bus-01').set({
    bus_id: 'bus-01',
    driver_id: 'seed-driver-1',
    latitude: 26.8401,
    longitude: 75.7601,
    speed_kmh: 28,
    heading: 250,
    is_sharing: true,
    trip_direction: 'to_campus',
    updated_at: FieldValue.serverTimestamp(),
  });
  await db.collection('live_locations').doc('bus-02').set({
    bus_id: 'bus-02',
    driver_id: 'seed-driver-2',
    latitude: 26.802,
    longitude: 75.841,
    speed_kmh: 0,
    heading: 0,
    is_sharing: false,
    trip_direction: 'to_campus',
    updated_at: tenMinutesAgo,
  });
  console.log('Live locations: 1 sharing, 1 offline');

  const existingLogs = await db
    .collection('verification_logs')
    .where('reason', '==', 'Fee unpaid after deadline (seed)')
    .limit(1)
    .get();
  if (existingLogs.empty) {
    await db.collection('verification_logs').doc('log-seed-1').set({
      pass_id: 'pass-04',
      checked_by: 'seed-admin',
      result: 'ineligible',
      reason: 'Fee unpaid after deadline (seed)',
      checked_at: FieldValue.serverTimestamp(),
    });
  }

  console.log('\nSeed complete. Demo accounts (password Demo@1234):');
  for (const u of users) {
    console.log(`  ${u.role.padEnd(7)} ${u.email}  (${u.full_name})`);
  }
}

run().catch((error) => {
  console.error('Seed failed:', error);
  process.exit(1);
});
