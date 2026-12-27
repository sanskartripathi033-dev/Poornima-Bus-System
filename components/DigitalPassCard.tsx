'use client';

import { useEffect, useRef } from 'react';
import QRCode from 'qrcode';
import { AlertOctagon, Bus, CalendarClock, CheckCircle2, CreditCard, MapPin, UserRound } from 'lucide-react';
import { Bus as BusType, BusPass, BusRoute, BusStop, Profile, VALIDITY_LABEL } from '@/lib/types';
import { Badge } from './ui';

interface DigitalPassCardProps {
  profile: Profile;
  pass: BusPass | null;
  bus?: BusType | null;
  route?: BusRoute | null;
  stop?: BusStop | null;
}

function statusTone(status: BusPass['validity_status'] | null): 'ok' | 'warn' | 'bad' | 'off' {
  if (!status) return 'off';
  if (status === 'eligible') return 'ok';
  if (status === 'pending') return 'warn';
  return 'bad';
}

function initials(name: string): string {
  return name
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

export default function DigitalPassCard({ profile, pass, bus, route, stop }: DigitalPassCardProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const passCode = pass?.pass_code || 'NOT-ISSUED';
  const eligible = pass?.validity_status === 'eligible';
  const statusText = pass ? VALIDITY_LABEL[pass.validity_status] : 'NOT ISSUED';

  useEffect(() => {
    if (!canvasRef.current) return;
    void QRCode.toCanvas(canvasRef.current, passCode, {
      width: 116,
      margin: 1,
      color: { dark: '#0F172A', light: '#FFFFFF' },
    });
  }, [passCode]);

  return (
    <div className="w-full max-w-[440px]">
      <div className="overflow-hidden rounded-xl border border-line bg-surface shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        {/* Card header */}
        <div className="flex items-center justify-between gap-3 border-b border-line bg-[#0F172A] px-5 py-4 text-white">
          <div className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-white text-ink">
              <Bus className="h-4 w-4" />
            </span>
            <div>
              <p className="text-xs font-extrabold leading-tight tracking-tight">PU DigiBus</p>
              <p className="num text-[9px] uppercase tracking-[0.14em] text-white/60">Student transit ID</p>
            </div>
          </div>
          <span
            className={`num rounded-md border px-2 py-1 text-[10px] font-bold uppercase tracking-[0.1em] ${
              eligible
                ? 'border-[#0D9488]/60 bg-[#0D9488]/20 text-[#5EEAD4]'
                : 'border-[#B91C1C]/60 bg-[#B91C1C]/25 text-[#FCA5A5]'
            }`}
          >
            {statusText}
          </span>
        </div>

        {/* Identity */}
        <div className="flex items-start gap-3.5 px-5 pt-5">
          <div className="flex h-14 w-14 flex-shrink-0 items-center justify-center overflow-hidden rounded-lg border border-line bg-canvas text-sm font-extrabold text-ink">
            {profile.avatar_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={profile.avatar_url} alt={profile.full_name} className="h-full w-full object-cover" />
            ) : (
              initials(profile.full_name)
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="num text-[9px] font-bold uppercase tracking-[0.14em] text-off">Pass holder</p>
            <h3 className="truncate text-lg font-extrabold leading-tight tracking-tight text-ink">
              {profile.full_name}
            </h3>
            <p className="num mt-0.5 text-xs text-ink-2">
              {profile.enrollment_no || 'Enrollment no. pending'}
            </p>
            {(profile.department || profile.phone) && (
              <p className="mt-0.5 truncate text-[11px] text-off">
                {[profile.department, profile.phone].filter(Boolean).join(' · ')}
              </p>
            )}
          </div>
        </div>

        {/* Details + QR */}
        <div className="mt-4 flex gap-4 px-5 pb-5">
          <dl className="grid flex-1 grid-cols-2 gap-x-3 gap-y-3">
            <div>
              <dt className="num flex items-center gap-1 text-[9px] font-bold uppercase tracking-[0.12em] text-off">
                <CreditCard className="h-3 w-3" /> Pass serial
              </dt>
              <dd className="num mt-0.5 text-[13px] font-bold text-ink">{passCode}</dd>
            </div>
            <div>
              <dt className="num flex items-center gap-1 text-[9px] font-bold uppercase tracking-[0.12em] text-off">
                <Bus className="h-3 w-3" /> Bus
              </dt>
              <dd className="num mt-0.5 text-[13px] font-bold text-ink">
                {bus?.bus_number || 'Not assigned'}
              </dd>
            </div>
            <div className="col-span-2">
              <dt className="num flex items-center gap-1 text-[9px] font-bold uppercase tracking-[0.12em] text-off">
                <MapPin className="h-3 w-3" /> Pick-up stop
              </dt>
              <dd className="mt-0.5 text-[13px] font-semibold text-ink">
                {stop?.name || 'Not assigned'}
                {route && (
                  <span className="num ml-1.5 text-[11px] font-medium text-off">
                    · {route.code} {route.name}
                  </span>
                )}
              </dd>
            </div>
            <div>
              <dt className="num flex items-center gap-1 text-[9px] font-bold uppercase tracking-[0.12em] text-off">
                <CalendarClock className="h-3 w-3" /> Valid from
              </dt>
              <dd className="num mt-0.5 text-xs font-semibold text-ink">{pass?.valid_from || '—'}</dd>
            </div>
            <div>
              <dt className="num flex items-center gap-1 text-[9px] font-bold uppercase tracking-[0.12em] text-off">
                <CalendarClock className="h-3 w-3" /> Valid until
              </dt>
              <dd className="num mt-0.5 text-xs font-semibold text-ink">{pass?.valid_until || '—'}</dd>
            </div>
            <div>
              <dt className="num flex items-center gap-1 text-[9px] font-bold uppercase tracking-[0.12em] text-off">
                <UserRound className="h-3 w-3" /> Fee
              </dt>
              <dd className="mt-0.5">
                <Badge tone={pass?.fee_paid ? 'ok' : 'warn'}>
                  {pass?.fee_paid ? 'Paid' : 'Unpaid'}
                </Badge>
              </dd>
            </div>
            <div>
              <dt className="num text-[9px] font-bold uppercase tracking-[0.12em] text-off">Status</dt>
              <dd className="mt-0.5">
                <Badge tone={statusTone(pass?.validity_status ?? null)}>{statusText}</Badge>
              </dd>
            </div>
          </dl>

          <div className="flex flex-col items-center justify-center">
            <div className="rounded-lg border border-line bg-white p-1.5">
              <canvas ref={canvasRef} className="rounded" width={116} height={116} />
            </div>
            <p className="num mt-1.5 text-[8px] font-bold uppercase tracking-[0.12em] text-off">Scan to verify</p>
          </div>
        </div>

        <div
          className={`flex items-center gap-2 border-t px-5 py-2.5 text-[10px] font-bold uppercase tracking-[0.08em] ${
            eligible
              ? 'border-line bg-canvas text-ink-2'
              : 'border-bad/25 bg-bad/5 text-bad'
          }`}
        >
          {eligible ? (
            <>
              <CheckCircle2 className="h-3.5 w-3.5 text-ok" /> Eligible for boarding on the assigned bus
            </>
          ) : (
            <>
              <AlertOctagon className="h-3.5 w-3.5" /> Not valid for boarding · {pass ? statusText.toLowerCase() : 'pass not issued'}
            </>
          )}
        </div>
      </div>

      {!eligible && (
        <div className="mt-3 flex items-start gap-2.5 rounded-lg border border-bad/25 bg-bad/5 px-4 py-3">
          <AlertOctagon className="mt-0.5 h-4 w-4 flex-shrink-0 text-bad" />
          <div className="text-sm">
            <p className="font-bold text-bad">
              {pass ? `Boarding blocked — pass is ${statusText.toLowerCase()}` : 'No bus pass issued'}
            </p>
            <p className="mt-0.5 text-xs text-ink-2">
              {pass
                ? 'Contact the transport office to restore eligibility.'
                : 'Visit the transport office to get a bus pass assigned.'}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
