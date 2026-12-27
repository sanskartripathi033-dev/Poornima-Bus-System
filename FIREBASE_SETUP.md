# PU DigiBus — Firebase setup, rules and demo data

The project uses **Firebase** (Auth + Firestore) for the backend. Firebase was
already configured in this repository, so the requested SQL/RLS schema is
implemented as Firestore collections plus strict `firestore.rules`.

## Collections (schema)

| Collection | Key fields |
| --- | --- |
| `profiles` | `id` (= Auth UID), `full_name`, `email`, `role` (`admin`/`driver`/`student`), `enrollment_no`, `department`, `phone`, `avatar_url`, `is_active`, `created_at` |
| `buses` | `bus_number` (unique in app logic), `registration_plate`, `capacity`, `status` (`active`/`maintenance`/`inactive`), `assigned_driver_id` → profiles, `route_id` → routes |
| `routes` | `name`, `code`, `shift` (`morning_pickup`/`evening_drop`/`both`), `active_date`, `notes` |
| `stops` | `route_id`, `name`, `sequence_order`, `latitude`, `longitude`, `scheduled_time` (HH:mm) |
| `bus_passes` | `student_id`, `bus_id`, `route_id`, `pickup_stop_id`, `pass_code` (unique), `validity_status` (`eligible`/`expired`/`suspended`/`pending`), `valid_from`, `valid_until`, `fee_paid`, `updated_at` |
| `live_locations` | doc ID = `bus_id`, `driver_id`, `latitude`, `longitude`, `speed_kmh`, `heading`, `is_sharing`, `trip_direction` (`to_campus`/`from_campus`), `updated_at` |
| `daily_announcements` | `target_date`, `route_id` (nullable), `bus_id` (nullable), `title`, `message`, `created_by`, `created_at` |
| `daily_dispatches` | `target_date`, `direction`, `route_id`, `bus_id`, `note`, `created_by`, `created_at` (doc ID = `date_route_direction`) |
| `verification_logs` | `pass_id`, `checked_by`, `result` (`eligible`/`ineligible`), `reason`, `checked_at` |
| `authorized_staff` | doc ID = lowercased email, `role` (`admin`/`driver`), `is_active`, `name`, `added_at` |

`is_active` on `profiles` and the `daily_dispatches` collection are small
extensions needed for account deactivation and the daily dispatch board.

## Security rules (Firestore equivalent of RLS)

Rules live in `firestore.rules`.

- **Admin** (`profiles/{uid}.role == 'admin'`): full CRUD on all collections.
- **Driver**: read buses/routes/stops and passes for the assigned bus; write
  `live_locations/{busId}` only for the assigned bus; insert
  `verification_logs` only for passes on the assigned bus; read student profiles.
- **Student**: read own profile, own pass, and read-only buses, routes, stops,
  announcements, dispatches and live locations.
- **Authorized staff**: only emails listed in `authorized_staff` can open the
  admin or driver console. Listing an email grants that role; removing or
  disabling the entry removes access on the next sign-in.
- Users can create only their own student profile on sign-up and cannot change
  their role, email or active flag. Deactivated or unverified accounts are denied.

## 1. Environment

`.env.local` needs the Firebase web config:

```bash
NEXT_PUBLIC_FIREBASE_API_KEY=...
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=...
NEXT_PUBLIC_FIREBASE_PROJECT_ID=...
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=...
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=...
NEXT_PUBLIC_FIREBASE_APP_ID=...
```

Optional map provider (default is OpenStreetMap, no key needed):

```bash
NEXT_PUBLIC_MAP_PROVIDER=mapbox
NEXT_PUBLIC_MAPBOX_TOKEN=...
```

Server/API routes (admin user creation) use Firebase Admin credentials. Either
put `serviceAccountKey.json` in the project root (ignored by git) or set
`FIREBASE_SERVICE_ACCOUNT_KEY` to the JSON content.

## 2. Seed demo data

```bash
npm run seed
```

Creates 1 admin, 2 drivers, 5 students, 2 routes with ordered stops, 2 buses,
passes (eligible/expired/suspended/pending), today's dispatch board, daily
announcements, a sample audit log and live locations (one sharing, one stale).
Safe to run again; fixed IDs are overwritten.

All demo accounts use password `Demo@1234`:

| Role | Email |
| --- | --- |
| Admin | `admin@poornima.edu.in` |
| Driver (PU-01, route N1) | `driver1@poornima.edu.in` |
| Driver (PU-02, route S1) | `driver2@poornima.edu.in` |
| Student (eligible) | `student1@poornima.edu.in` |
| Student (eligible) | `student2@poornima.edu.in` |
| Student (expired) | `student3@poornima.edu.in` |
| Student (suspended) | `student4@poornima.edu.in` |
| Student (pending) | `student5@poornima.edu.in` |

Sign in with the email and password of the role you need. The login page has
role tabs for Student, Driver and Admin. Each account opens only its own
console: `/admin`, `/driver` or `/student`. A mismatched route redirects to the
signed-in user's console, and Firestore rules block data access across roles.
Use the role menu in the top bar to sign out and open another console.

## 2.1 Authorize admin and driver emails

Admin and driver access is controlled by the `authorized_staff` collection.
Document ID is the lowercased email. Add these fields:

- `role`: `admin` or `driver`
- `is_active`: `true`
- `name`: optional display name

Users created with Admin -> Fleet & Drivers are added to this list
automatically. To authorize an email directly, add the document in the Firebase
console. The account must also sign in with that email. Removing the document
or setting `is_active` to `false` removes access on the next sign-in.

## 3. Publish security rules

```bash
node scripts/deploy-rules.mjs
```

This validates and publishes `firestore.rules` to the `pu-buslink` project.

## 4. Run the app

```bash
npm run dev
```

The landing page is at `/`. It has install, sign in and sign up actions.
Role entry points: `/admin`, `/driver`, `/student`. Sign-in redirects by role.
For the install button, run the production build (`npm run build && npm start`) or
deploy to HTTPS. The service worker is off in dev mode.

## Notes

- **Mobile GPS / HTTPS**: `navigator.geolocation` needs a secure context.
  `http://localhost` works on a computer. Phones must use HTTPS (tunnel or
  deployment) for live location sharing.
- **Map tiles**: default OpenStreetMap tiles are used. For production traffic,
  switch to Mapbox or another tile provider with the env vars above.
- **Realtime**: all panels subscribe to Firestore snapshots. Driver GPS
  heartbeats are considered stale after 45 seconds.
- Old collections (`users`, `alerts`, `config`) from the previous version are no
  longer used by the app and can be removed in the Firebase console.
