# PU DigiBus — Poornima University Bus Tracking & Management

Production-ready Next.js (App Router) + TypeScript + Tailwind CSS application
with Firebase Auth, Firestore, strict security rules and role-based consoles.

## Landing page

`/` is a public landing page. Visitors can install the web app (PWA), sign in,
or create a student account. Install works in the production build on localhost
or on a published HTTPS link.

## Roles

- **Admin** (`/admin`): fleet, drivers, routes and ordered stops (map picker),
  students and bus passes, daily dispatch board and service notices, eligibility
  and digital ID verification with audit logs, live fleet map with stale-GPS
  warnings.
- **Driver** (`/driver`): trip direction, assigned bus/route/stops, live GPS
  sharing (`watchPosition`, high accuracy), permission/network/background
  handling, End Trip, boarding pass check.
- **Student** (`/student`): today's bus briefing, live route tracker with
  distance/ETA, digital identity card with eligibility badge and block notice.

Admin and driver access is limited to emails in the Firestore
`authorized_staff` collection. The login page has role tabs and the top bar has
a role menu to switch consoles.

## Quick start

```bash
npm install
npm run seed         # demo users, routes, buses, passes, today's dispatch
node scripts/deploy-rules.mjs   # publish firestore.rules
npm run dev
```

Demo password for all seeded accounts: `Demo@1234`.
See `FIREBASE_SETUP.md` for accounts, schema, rules, environment variables and
manual steps (map provider, HTTPS for mobile GPS).

## Checks

```bash
npm run typecheck
npm run lint
npm run build
```
