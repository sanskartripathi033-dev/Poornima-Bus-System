import type { CSSProperties } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpRight,
  BellRing,
  Bus,
  CalendarClock,
  Check,
  ChevronDown,
  Download,
  MapPin,
  Navigation,
  QrCode,
  Route as RouteIcon,
  Share,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import LandingHeader from '@/components/LandingHeader';
import InstallAppButton from '@/components/InstallAppButton';
import PublicOnly from '@/components/PublicOnly';

const MARQUEE_ITEMS = [
  'Live GPS tracking',
  'Stop ETAs',
  'Digital bus pass',
  'Daily dispatch',
  'Route notices',
  'Verified boarding',
];

const STEPS = [
  {
    no: '01',
    title: 'Install the app',
    text: 'Tap Install on this page. PU DigiBus sits on your phone or desktop like any other app. No app store needed.',
  },
  {
    no: '02',
    title: 'Create your student account',
    text: 'Sign up with your university email. Driver and admin accounts come from the transport office.',
  },
  {
    no: '03',
    title: 'Find your route',
    text: 'Open today’s briefing. Check your route, stops, direction and service notices in one place.',
  },
  {
    no: '04',
    title: 'Track and board',
    text: 'Follow the live map and stop ETA. Show your QR pass at the door and get on.',
  },
];

const FAQS = [
  {
    q: 'Is PU DigiBus free?',
    a: 'Yes. It is free for students of Poornima University. You only need a university email to create a student account.',
  },
  {
    q: 'Do I have to install the app?',
    a: 'No. You can sign in from any browser. Install the app if you want faster access from your home screen.',
  },
  {
    q: 'Who can create an account?',
    a: 'Students can sign up with their university email. Driver and admin accounts are created by the transport office.',
  },
  {
    q: 'Does live tracking show my location?',
    a: 'No. Only drivers share bus location, and only during an active trip. Students only view the bus location.',
  },
  {
    q: 'My pass shows blocked or expired. What now?',
    a: 'The pass card shows the exact state: pending, expired or suspended. Contact the transport office to fix it.',
  },
];

const tilt = (deg: string): CSSProperties => ({ '--tilt': deg }) as CSSProperties;

export default function LandingPage() {
  return (
    <PublicOnly>
      <LandingHeader />

      <main className="relative overflow-hidden bg-canvas text-ink">
        {/* ── Hero ─────────────────────────────────────────────── */}
        <section className="relative pb-10 pt-28 sm:pt-36">
          <div
            className="pointer-events-none absolute -top-40 right-[-10%] h-[460px] w-[460px] rounded-full bg-lime/35 blur-[120px]"
            aria-hidden="true"
          />
          <div className="relative mx-auto max-w-[1440px] px-4 sm:px-8">
            <p className="num inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-ink-2">
              <span className="h-1.5 w-1.5 rounded-full bg-ok live-dot" />
              Poornima University · Jaipur
            </p>

            <h1 className="mt-5 select-none text-[clamp(3.6rem,15.5vw,13.5rem)] font-extrabold uppercase leading-[0.8] tracking-[-0.055em]">
              <span className="block">Your bus,</span>
              <span className="block">
                On <span className="text-outline">time</span>.
              </span>
            </h1>

            <div className="mt-8 grid items-end gap-10 lg:mt-12 lg:grid-cols-12 lg:gap-12">
              <div className="lg:col-span-5">
                <p className="max-w-md text-base leading-relaxed text-ink-2 sm:text-lg">
                  Poornima University’s campus bus, in your pocket. Track the bus live, check your
                  stop ETA, and show your digital pass at the door.
                </p>

                <div className="mt-7 flex flex-wrap items-center gap-2.5">
                  <InstallAppButton tone="ink" size="lg" label="Install the app" />
                  <Link
                    href="/signup"
                    className="inline-flex items-center gap-2 rounded-full border border-line-strong bg-surface px-6 py-3 text-sm font-semibold text-ink transition-colors hover:border-ink sm:text-base"
                  >
                    Create student account <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>

                <p className="mt-4 text-sm text-ink-2">
                  Already have an account?{' '}
                  <Link
                    href="/login"
                    className="font-semibold text-ink underline decoration-line-strong underline-offset-4 transition-colors hover:decoration-ink"
                  >
                    Sign in
                  </Link>
                </p>
                <p className="num mt-6 text-[10px] font-bold uppercase tracking-[0.16em] text-off">
                  Android · iPhone · Desktop · Free for students
                </p>
              </div>

              {/* Live board visual */}
              <div className="relative lg:col-span-7">
                <div className="relative aspect-[5/4] max-h-[520px] overflow-hidden rounded-[32px] border border-line bg-ink shadow-[0_30px_80px_rgba(15,23,42,0.18)] sm:aspect-[16/10]">
                  <Image
                    src="/poornima-university.webp"
                    alt="Poornima University campus, Jaipur"
                    fill
                    priority
                    sizes="(min-width: 1024px) 58vw, 100vw"
                    className="object-cover opacity-80"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/45 to-ink/10" />

                  <div className="absolute left-4 top-4 flex flex-wrap items-center gap-2 sm:left-6 sm:top-6">
                    <span className="inline-flex items-center gap-2 rounded-full bg-white/95 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-ink">
                      <span className="h-1.5 w-1.5 rounded-full bg-ok live-dot" />
                      Live · Route N1
                    </span>
                    <span className="num rounded-full border border-white/25 bg-ink/40 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-white backdrop-blur">
                      PU-01
                    </span>
                  </div>

                  <div className="absolute inset-x-4 bottom-4 rounded-2xl border border-white/25 bg-white/95 p-4 backdrop-blur sm:inset-x-6 sm:bottom-6 sm:p-5">
                    <div className="flex items-end justify-between gap-4">
                      <div>
                        <p className="num text-[9px] font-bold uppercase tracking-[0.14em] text-off">
                          Next stop
                        </p>
                        <p className="mt-1 text-lg font-extrabold tracking-tight text-ink sm:text-xl">
                          Academic Block
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="num text-2xl font-bold tabular-nums text-ink sm:text-3xl">
                          04<span className="text-sm font-semibold text-off"> min</span>
                        </p>
                        <p className="num text-[9px] font-bold uppercase tracking-[0.12em] text-ok-strong">
                          On time
                        </p>
                      </div>
                    </div>
                    <div className="relative mt-4 h-1.5 rounded-full bg-line">
                      <div className="absolute inset-y-0 left-0 w-[62%] rounded-full bg-ink" />
                      <span className="absolute left-[62%] top-1/2 flex h-6 w-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-ink text-lime shadow-md">
                        <Bus className="h-3 w-3" />
                      </span>
                    </div>
                  </div>
                </div>

                {/* Floating pass badge */}
                <div
                  className="float-soft absolute -right-2 top-14 hidden items-center gap-2.5 rounded-2xl border border-line bg-surface/95 px-3.5 py-2.5 shadow-[0_14px_40px_rgba(15,23,42,0.14)] backdrop-blur sm:flex"
                  style={tilt('3deg')}
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-lime text-ink">
                    <QrCode className="h-4 w-4" />
                  </span>
                  <span>
                    <span className="block text-[11px] font-bold text-ink">Digital pass</span>
                    <span className="num block text-[9px] font-bold uppercase tracking-[0.12em] text-ok-strong">
                      Valid · PU-2026-1001
                    </span>
                  </span>
                </div>

                {/* Floating route badge */}
                <div
                  className="float-soft absolute -left-2 bottom-24 hidden items-center gap-2 rounded-full border border-line bg-surface/95 px-3.5 py-2 shadow-[0_14px_40px_rgba(15,23,42,0.14)] backdrop-blur sm:flex lg:-left-5"
                  style={{ ...tilt('-3deg'), animationDelay: '1.2s' }}
                >
                  <RouteIcon className="h-4 w-4 text-ink" />
                  <span className="num text-[10px] font-bold uppercase tracking-[0.12em] text-ink">
                    5 stops ahead
                  </span>
                </div>
              </div>
            </div>

            {/* Stats */}
            <div className="reveal mt-14 grid grid-cols-2 gap-px overflow-hidden rounded-3xl border border-line bg-line sm:mt-20 sm:grid-cols-4">
              {[
                { value: '2', label: 'Campus routes' },
                { value: '10', label: 'Stops mapped' },
                { value: '< 1 min', label: 'GPS refresh' },
                { value: '3', label: 'Role consoles' },
              ].map((stat) => (
                <div key={stat.label} className="bg-surface px-5 py-6 sm:px-7">
                  <p className="num text-2xl font-bold tracking-tight text-ink sm:text-3xl">
                    {stat.value}
                  </p>
                  <p className="num mt-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-off">
                    {stat.label}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ── Marquee ──────────────────────────────────────────── */}
        <div className="mt-8 overflow-hidden border-y border-ink bg-ink py-3.5 text-white sm:mt-12">
          <div className="marquee-track">
            {[0, 1].map((copy) => (
              <div
                key={copy}
                className="flex shrink-0 items-center gap-8 pr-8"
                aria-hidden={copy === 1}
              >
                {MARQUEE_ITEMS.map((item) => (
                  <span key={item} className="flex items-center gap-8">
                    <span className="num text-[11px] font-bold uppercase tracking-[0.2em] sm:text-xs">
                      {item}
                    </span>
                    <span className="h-1.5 w-1.5 rounded-full bg-lime" />
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>

        {/* ── Features ─────────────────────────────────────────── */}
        <section id="features" className="scroll-mt-24 py-20 sm:py-28">
          <div className="mx-auto max-w-[1440px] px-4 sm:px-8">
            <div className="grid gap-6 lg:grid-cols-12 lg:items-end">
              <div className="lg:col-span-8">
                <p className="num mb-4 text-[10px] font-bold uppercase tracking-[0.2em] text-off">
                  What you get
                </p>
                <h2 className="text-[clamp(2.6rem,6.3vw,5.4rem)] font-extrabold uppercase leading-[0.86] tracking-[-0.045em]">
                  Not just a bus.
                  <br />
                  A whole <span className="text-outline">system</span>.
                </h2>
              </div>
              <p className="max-w-sm text-sm leading-relaxed text-ink-2 lg:col-span-4">
                Every part of campus transit works as one: live location, stop ETA, pass checks,
                daily dispatch and notices for students.
              </p>
            </div>

            <div className="mt-10 grid gap-3 sm:mt-14 md:grid-cols-12 sm:gap-4">
              {/* Live GPS */}
              <article className="reveal group relative overflow-hidden rounded-[28px] bg-ink p-6 text-white sm:col-span-7 sm:p-9">
                <div className="flex items-center justify-between">
                  <span className="num text-[10px] font-bold uppercase tracking-[0.16em] text-white/45">
                    01 · Live GPS
                  </span>
                  <Navigation className="h-5 w-5 text-lime" />
                </div>
                <h3 className="mt-14 text-3xl font-extrabold tracking-tight sm:mt-24 sm:text-4xl">
                  See the bus move.
                </h3>
                <p className="mt-3 max-w-md text-sm leading-relaxed text-white/60">
                  Drivers share location during the trip. Students see the bus on the map, the next
                  stop and a live ETA.
                </p>
                <div className="mt-8 flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 p-3">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-lime text-ink">
                    <Bus className="h-4 w-4" />
                  </span>
                  <span className="h-px flex-1 bg-white/20" />
                  <span className="num text-[10px] font-bold uppercase tracking-[0.12em] text-white/60">
                    N1 · Academic Block
                  </span>
                  <span className="h-px flex-1 bg-white/20" />
                  <span className="h-2.5 w-2.5 rounded-full border-2 border-lime" />
                </div>
              </article>

              {/* Digital pass */}
              <article className="reveal group relative overflow-hidden rounded-[28px] bg-lime p-6 text-ink sm:col-span-5 sm:p-9">
                <div className="flex items-center justify-between">
                  <span className="num text-[10px] font-bold uppercase tracking-[0.16em] text-ink/55">
                    02 · Digital pass
                  </span>
                  <QrCode className="h-5 w-5" />
                </div>
                <h3 className="mt-14 text-3xl font-extrabold tracking-tight sm:mt-20 sm:text-4xl">
                  One scan.
                  <br />
                  Zero paper.
                </h3>
                <p className="mt-3 max-w-sm text-sm leading-relaxed text-ink/70">
                  Your bus pass lives in your account. It shows validity, fee state and a QR code
                  for the driver.
                </p>
                <div className="mt-8 flex items-center justify-between gap-3 rounded-2xl bg-surface/90 p-3.5 shadow-sm">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-ink text-white">
                      <QrCode className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="num text-[11px] font-bold text-ink">PU-2026-1001</p>
                      <p className="num text-[9px] font-bold uppercase tracking-[0.12em] text-ok-strong">
                        Eligible · Active
                      </p>
                    </div>
                  </div>
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-ok text-white">
                    <Check className="h-3.5 w-3.5" />
                  </span>
                </div>
              </article>

              {/* Stop list */}
              <article className="reveal rounded-[28px] border border-line bg-surface p-6 transition-transform duration-300 hover:-translate-y-1 sm:col-span-5 sm:p-8">
                <div className="flex items-center justify-between">
                  <span className="num text-[10px] font-bold uppercase tracking-[0.16em] text-off">
                    03 · Stop ETAs
                  </span>
                  <MapPin className="h-5 w-5 text-ink" />
                </div>
                <h3 className="mt-8 text-2xl font-extrabold tracking-tight sm:text-3xl">
                  Know your stop.
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-2">
                  Leave your room at the right time. No more standing at the gate and guessing.
                </p>
                <ul className="mt-6 divide-y divide-line border-y border-line text-sm">
                  {[
                    { name: 'Academic Block', eta: '04 min', tone: 'text-ok-strong' },
                    { name: 'Library Circle', eta: '09 min', tone: 'text-ink-2' },
                    { name: 'Hostel Gate', eta: '14 min', tone: 'text-ink-2' },
                  ].map((stop) => (
                    <li key={stop.name} className="flex items-center justify-between py-2.5">
                      <span className="flex items-center gap-2.5 font-medium text-ink">
                        <span className="h-2 w-2 rounded-full border-2 border-ink bg-surface" />
                        {stop.name}
                      </span>
                      <span className={`num text-[11px] font-bold ${stop.tone}`}>{stop.eta}</span>
                    </li>
                  ))}
                </ul>
              </article>

              {/* Dispatch */}
              <article className="reveal rounded-[28px] border border-line bg-surface p-6 transition-transform duration-300 hover:-translate-y-1 sm:col-span-7 sm:p-8">
                <div className="flex items-center justify-between">
                  <span className="num text-[10px] font-bold uppercase tracking-[0.16em] text-off">
                    04 · Daily dispatch
                  </span>
                  <CalendarClock className="h-5 w-5 text-ink" />
                </div>
                <div className="mt-8 grid gap-6 lg:grid-cols-2 lg:items-end">
                  <div>
                    <h3 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
                      Right bus, right day.
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-ink-2">
                      Morning pick-up and evening drop for each route. If a bus changes, a notice
                      tells you before you leave.
                    </p>
                  </div>
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between rounded-2xl border border-line bg-canvas px-4 py-3">
                      <span>
                        <span className="num block text-[9px] font-bold uppercase tracking-[0.14em] text-off">
                          Morning · Pick-up
                        </span>
                        <span className="mt-0.5 block text-sm font-bold text-ink">Route N1 · PU-01</span>
                      </span>
                      <ArrowRight className="h-4 w-4 text-ink-2" />
                    </div>
                    <div className="flex items-center justify-between rounded-2xl border border-line bg-canvas px-4 py-3">
                      <span>
                        <span className="num block text-[9px] font-bold uppercase tracking-[0.14em] text-off">
                          Evening · Drop
                        </span>
                        <span className="mt-0.5 block text-sm font-bold text-ink">Route N1 · PU-01</span>
                      </span>
                      <ArrowRight className="h-4 w-4 text-ink-2" />
                    </div>
                    <p className="flex items-center gap-2 px-1 pt-1 text-xs text-ink-2">
                      <BellRing className="h-3.5 w-3.5 text-warn" />
                      Service notices appear on your briefing.
                    </p>
                  </div>
                </div>
              </article>
            </div>

            {/* Why it helps */}
            <div className="mt-16 grid gap-8 border-t border-line pt-8 sm:mt-24 md:grid-cols-3">
              {[
                {
                  title: 'Know before you leave',
                  text: 'Live ETA at your stop removes the guesswork from your morning.',
                },
                {
                  title: 'No lost or forgotten passes',
                  text: 'Your digital pass lives in your account, with a clear validity state.',
                },
                {
                  title: 'A faster, safer gate',
                  text: 'Drivers scan passes and log each check in seconds.',
                },
              ].map((item, i) => (
                <div key={item.title}>
                  <span className="num text-[10px] font-bold uppercase tracking-[0.18em] text-off">
                    0{i + 1}
                  </span>
                  <h3 className="mt-2 text-lg font-bold tracking-tight text-ink">{item.title}</h3>
                  <p className="mt-1.5 max-w-xs text-sm leading-relaxed text-ink-2">{item.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ── How it works ─────────────────────────────────────── */}
        <section id="how" className="scroll-mt-24 border-y border-line bg-surface py-20 sm:py-28">
          <div className="mx-auto max-w-[1440px] px-4 sm:px-8">
            <div className="grid gap-6 lg:grid-cols-12 lg:items-end">
              <div className="lg:col-span-8">
                <p className="num mb-4 text-[10px] font-bold uppercase tracking-[0.2em] text-off">
                  How it works
                </p>
                <h2 className="text-[clamp(2.6rem,6.3vw,5.4rem)] font-extrabold uppercase leading-[0.86] tracking-[-0.045em]">
                  Ready in
                  <br />
                  four <span className="text-outline">steps</span>.
                </h2>
              </div>
              <p className="max-w-sm text-sm leading-relaxed text-ink-2 lg:col-span-4">
                From first open to your first ride in a few minutes. No app store, no paperwork.
              </p>
            </div>

            <div className="mt-10 border-t border-line sm:mt-14">
              {STEPS.map((step) => (
                <div
                  key={step.no}
                  className="reveal group grid gap-3 border-b border-line py-7 transition-all duration-300 hover:bg-canvas sm:grid-cols-[100px_1fr_auto] sm:items-center sm:gap-6 sm:px-4 sm:py-9"
                >
                  <span className="num text-sm font-bold text-off transition-colors group-hover:text-ink">
                    {step.no}
                  </span>
                  <div>
                    <h3 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
                      {step.title}
                    </h3>
                    <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-ink-2">
                      {step.text}
                    </p>
                  </div>
                  <span className="hidden h-10 w-10 items-center justify-center rounded-full border border-line text-ink transition-colors group-hover:border-ink group-hover:bg-ink group-hover:text-white sm:flex">
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <InstallAppButton tone="ink" size="lg" label="Install the app" />
              <Link
                href="/signup"
                className="inline-flex items-center gap-2 rounded-full border border-line-strong bg-surface px-6 py-3 text-sm font-semibold text-ink transition-colors hover:border-ink sm:text-base"
              >
                Create student account <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </section>

        {/* ── Roles ────────────────────────────────────────────── */}
        <section id="roles" className="scroll-mt-24 py-20 sm:py-28">
          <div className="mx-auto max-w-[1440px] px-4 sm:px-8">
            <div className="grid gap-6 lg:grid-cols-12 lg:items-end">
              <div className="lg:col-span-8">
                <p className="num mb-4 text-[10px] font-bold uppercase tracking-[0.2em] text-off">
                  Built for three roles
                </p>
                <h2 className="text-[clamp(2.6rem,6.3vw,5.4rem)] font-extrabold uppercase leading-[0.86] tracking-[-0.045em]">
                  One app.
                  <br />
                  Three <span className="text-outline">consoles</span>.
                </h2>
              </div>
              <p className="max-w-sm text-sm leading-relaxed text-ink-2 lg:col-span-4">
                Each role gets its own console and its own data. Students, drivers and admins only
                see what they need.
              </p>
            </div>

            <div className="mt-10 grid gap-3 sm:mt-14 md:grid-cols-3 sm:gap-4">
              {/* Student */}
              <article className="reveal flex flex-col rounded-[28px] bg-lime p-6 text-ink transition-transform duration-300 hover:-translate-y-1 sm:p-8">
                <span className="num text-[10px] font-bold uppercase tracking-[0.16em] text-ink/55">
                  For students
                </span>
                <h3 className="mt-6 text-3xl font-extrabold tracking-tight">
                  Your ride,
                  <br />
                  your rules.
                </h3>
                <ul className="mt-5 space-y-2.5 text-sm font-medium">
                  {[
                    'Live route tracker with ETA',
                    'Digital pass with validity badge',
                    'Today’s briefing and notices',
                    'Installable on phone or desktop',
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <Check className="mt-0.5 h-4 w-4 flex-shrink-0" />
                      {item}
                    </li>
                  ))}
                </ul>
                <div className="mt-auto flex flex-wrap gap-2 pt-7">
                  <Link
                    href="/signup"
                    className="inline-flex items-center gap-2 rounded-full bg-ink px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-ink/90"
                  >
                    Create account <ArrowUpRight className="h-4 w-4" />
                  </Link>
                  <Link
                    href="/login"
                    className="inline-flex items-center gap-2 rounded-full border border-ink/25 px-4 py-2 text-sm font-semibold text-ink transition-colors hover:border-ink"
                  >
                    Sign in
                  </Link>
                </div>
              </article>

              {/* Driver */}
              <article className="reveal flex flex-col rounded-[28px] bg-ink p-6 text-white transition-transform duration-300 hover:-translate-y-1 sm:p-8">
                <span className="num text-[10px] font-bold uppercase tracking-[0.16em] text-lime">
                  For drivers
                </span>
                <h3 className="mt-6 text-3xl font-extrabold tracking-tight">
                  Eyes on the road.
                  <br />
                  Trip on track.
                </h3>
                <ul className="mt-5 space-y-2.5 text-sm font-medium text-white/80">
                  {[
                    'Assigned bus and route at a glance',
                    'One-tap live GPS sharing',
                    'Passenger pass check',
                    'Clear permission and network warnings',
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <Check className="mt-0.5 h-4 w-4 flex-shrink-0 text-lime" />
                      {item}
                    </li>
                  ))}
                </ul>
                <div className="mt-auto pt-7">
                  <Link
                    href="/login"
                    className="inline-flex items-center gap-2 rounded-full bg-lime px-4 py-2 text-sm font-semibold text-ink transition-colors hover:brightness-95"
                  >
                    Driver sign in <ArrowUpRight className="h-4 w-4" />
                  </Link>
                </div>
              </article>

              {/* Admin */}
              <article className="reveal flex flex-col rounded-[28px] border border-line bg-surface p-6 text-ink transition-transform duration-300 hover:-translate-y-1 sm:p-8">
                <span className="num text-[10px] font-bold uppercase tracking-[0.16em] text-off">
                  For transport office
                </span>
                <h3 className="mt-6 text-3xl font-extrabold tracking-tight">
                  The whole fleet,
                  <br />
                  one console.
                </h3>
                <ul className="mt-5 space-y-2.5 text-sm font-medium text-ink-2">
                  {[
                    'Fleet, drivers, routes and stops',
                    'Students, passes and eligibility',
                    'Daily dispatch and service notices',
                    'Pass verification with audit log',
                    'Live fleet map with stale warnings',
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <Check className="mt-0.5 h-4 w-4 flex-shrink-0 text-ok-strong" />
                      {item}
                    </li>
                  ))}
                </ul>
                <div className="mt-auto pt-7">
                  <Link
                    href="/login"
                    className="inline-flex items-center gap-2 rounded-full bg-ink px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-ink/90"
                  >
                    Admin sign in <ArrowUpRight className="h-4 w-4" />
                  </Link>
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* ── Install ──────────────────────────────────────────── */}
        <section id="install" className="scroll-mt-24 pb-8 sm:pb-12">
          <div className="mx-auto max-w-[1440px] px-4 sm:px-8">
            <div className="relative overflow-hidden rounded-[36px] bg-ink p-6 text-white sm:p-12 lg:p-16">
              <div
                className="pointer-events-none absolute -right-16 -top-20 h-80 w-80 rounded-full bg-lime/25 blur-[110px]"
                aria-hidden="true"
              />
              <div className="relative grid gap-10 lg:grid-cols-12 lg:items-center">
                <div className="lg:col-span-7">
                  <p className="num mb-4 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-white/50">
                    <span className="h-1.5 w-1.5 rounded-full bg-lime" />
                    Install · Free for students
                  </p>
                  <h2 className="text-[clamp(2.5rem,6vw,5rem)] font-extrabold uppercase leading-[0.86] tracking-[-0.04em]">
                    Keep the bus
                    <br />
                    in your
                    <br />
                    <span className="text-lime">pocket.</span>
                  </h2>
                  <p className="mt-5 max-w-md text-sm leading-relaxed text-white/65 sm:text-base">
                    Install PU DigiBus once. It opens full screen from your home screen, keeps you
                    signed in and gets you to the live map faster.
                  </p>
                  <div className="mt-7 flex flex-wrap items-center gap-3">
                    <InstallAppButton tone="lime" size="lg" label="Install the app" />
                    <Link
                      href="/login"
                      className="inline-flex items-center gap-2 rounded-full border border-white/25 px-6 py-3 text-sm font-semibold text-white transition-colors hover:border-white sm:text-base"
                    >
                      Sign in in browser
                    </Link>
                  </div>
                  <p className="mt-4 text-xs leading-relaxed text-white/40">
                    Install works on the published HTTPS link or on localhost. Use Chrome on
                    Android or desktop, and Safari on iPhone.
                  </p>
                </div>

                <div className="space-y-3 lg:col-span-5">
                  {[
                    {
                      icon: Smartphone,
                      title: 'Android',
                      text: 'Install from Chrome. The app lands on your home screen.',
                    },
                    {
                      icon: Share,
                      title: 'iPhone and iPad',
                      text: 'Add to Home Screen from Safari. Opens like a native app.',
                    },
                    {
                      icon: Download,
                      title: 'Desktop',
                      text: 'Install from Chrome or Edge and open it from your dock or taskbar.',
                    },
                  ].map((item) => (
                    <div
                      key={item.title}
                      className="flex items-start gap-4 rounded-2xl border border-white/10 bg-white/5 p-4 transition-colors hover:bg-white/10"
                    >
                      <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-lime text-ink">
                        <item.icon className="h-4 w-4" />
                      </span>
                      <div>
                        <p className="text-sm font-bold">{item.title}</p>
                        <p className="mt-0.5 text-xs leading-relaxed text-white/55">{item.text}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ── FAQ ──────────────────────────────────────────────── */}
        <section id="faq" className="scroll-mt-24 py-16 sm:py-24">
          <div className="mx-auto grid max-w-[1440px] gap-10 px-4 sm:px-8 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <p className="num mb-4 text-[10px] font-bold uppercase tracking-[0.2em] text-off">
                Good to know
              </p>
              <h2 className="text-[clamp(2.4rem,4.8vw,4rem)] font-extrabold uppercase leading-[0.86] tracking-[-0.04em]">
                Questions,
                <br />
                <span className="text-outline">answered.</span>
              </h2>
            </div>
            <div className="lg:col-span-8">
              <div className="border-t border-line">
                {FAQS.map((faq) => (
                  <details key={faq.q} className="group border-b border-line py-5">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-base font-bold tracking-tight text-ink sm:text-lg [&::-webkit-details-marker]:hidden">
                      {faq.q}
                      <ChevronDown className="h-4 w-4 flex-shrink-0 text-off transition-transform duration-200 group-open:rotate-180" />
                    </summary>
                    <p className="mt-3 max-w-2xl text-sm leading-relaxed text-ink-2">{faq.a}</p>
                  </details>
                ))}
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* ── Footer ─────────────────────────────────────────────── */}
      <footer className="bg-ink text-white">
        <div className="mx-auto max-w-[1440px] px-4 py-14 sm:px-8 sm:py-20">
          <div className="grid gap-10 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <p className="num mb-4 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-white/45">
                <span className="h-1.5 w-1.5 rounded-full bg-lime" />
                PU DigiBus · Poornima University
              </p>
              <h2 className="text-[clamp(2.8rem,7vw,6rem)] font-extrabold uppercase leading-[0.84] tracking-[-0.05em]">
                Next bus.
                <br />
                <span className="text-lime">No wait.</span>
              </h2>
              <div className="mt-7 flex flex-wrap gap-2.5">
                <Link
                  href="/signup"
                  className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-white/90"
                >
                  Create student account <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/login"
                  className="inline-flex items-center rounded-full border border-white/25 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:border-white"
                >
                  Sign in
                </Link>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-8 lg:col-span-5">
              <div>
                <p className="num text-[10px] font-bold uppercase tracking-[0.18em] text-white/40">
                  Explore
                </p>
                <ul className="mt-4 space-y-2.5 text-sm text-white/70">
                  {[
                    { href: '#features', label: 'Features' },
                    { href: '#how', label: 'How it works' },
                    { href: '#roles', label: 'Roles' },
                    { href: '#install', label: 'Install app' },
                    { href: '#faq', label: 'FAQ' },
                  ].map((link) => (
                    <li key={link.href}>
                      <a href={link.href} className="transition-colors hover:text-white">
                        {link.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="num text-[10px] font-bold uppercase tracking-[0.18em] text-white/40">
                  Account
                </p>
                <ul className="mt-4 space-y-2.5 text-sm text-white/70">
                  <li>
                    <Link href="/login" className="transition-colors hover:text-white">
                      Student sign in
                    </Link>
                  </li>
                  <li>
                    <Link href="/login" className="transition-colors hover:text-white">
                      Driver sign in
                    </Link>
                  </li>
                  <li>
                    <Link href="/login" className="transition-colors hover:text-white">
                      Admin sign in
                    </Link>
                  </li>
                  <li>
                    <Link href="/verify-email" className="transition-colors hover:text-white">
                      Verify email
                    </Link>
                  </li>
                </ul>
              </div>
            </div>
          </div>

          <div className="mt-12 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-6 text-xs text-white/40">
            <span className="inline-flex items-center gap-2">
              <Bus className="h-3.5 w-3.5" />
              PU DigiBus · Transport Office, Poornima University, Jaipur
            </span>
            <span className="inline-flex items-center gap-2">
              <ShieldCheck className="h-3.5 w-3.5" />
              Role-based access · Secure sign in
            </span>
          </div>
        </div>
      </footer>
    </PublicOnly>
  );
}
