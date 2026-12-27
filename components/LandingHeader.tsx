'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, Bus, Menu, X } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import InstallAppButton from './InstallAppButton';
import { cn } from './ui';

const LINKS = [
  { href: '#features', label: 'Features' },
  { href: '#how', label: 'How it works' },
  { href: '#roles', label: 'Roles' },
  { href: '#install', label: 'Install' },
];

export default function LandingHeader() {
  const { user, profile, homePath } = useAuth();
  const [open, setOpen] = useState(false);

  const signedIn = Boolean(user && profile);

  return (
    <header className="fixed inset-x-0 top-0 z-50 px-3 pt-3 sm:px-5 sm:pt-4">
      <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-2 rounded-full border border-line bg-surface/85 py-2 pl-2 pr-2 shadow-[0_10px_40px_rgba(15,23,42,0.08)] backdrop-blur-xl sm:gap-3 sm:pl-3 sm:pr-2.5">
        <Link href="/" className="flex shrink-0 items-center gap-2" aria-label="PU DigiBus home">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-ink text-white">
            <Bus className="h-4 w-4" />
          </span>
          <span className="leading-none">
            <span className="block text-[15px] font-extrabold tracking-tight text-ink">PU DigiBus</span>
            <span className="num mt-0.5 hidden text-[8px] font-bold uppercase tracking-[0.18em] text-off sm:block">
              Poornima University
            </span>
          </span>
        </Link>

        <nav className="hidden items-center gap-1 lg:flex" aria-label="Landing page">
          {LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="rounded-full px-3.5 py-2 text-[13px] font-semibold text-ink-2 transition-colors hover:bg-canvas hover:text-ink"
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-1.5 sm:gap-2">
          {signedIn ? (
            <Link
              href={homePath}
              className="hidden items-center gap-1.5 rounded-full bg-ink px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-ink/90 sm:inline-flex"
            >
              Open console <ArrowUpRight className="h-4 w-4" />
            </Link>
          ) : (
            <>
              <Link
                href="/login"
                className="hidden rounded-full px-3.5 py-2 text-sm font-semibold text-ink-2 transition-colors hover:bg-canvas hover:text-ink sm:inline-flex"
              >
                Sign in
              </Link>
              <Link
                href="/signup"
                className="hidden items-center rounded-full border border-line-strong bg-surface px-4 py-2 text-sm font-semibold text-ink transition-colors hover:border-ink md:inline-flex"
              >
                Create account
              </Link>
            </>
          )}

          <span className="hidden md:inline-flex">
            <InstallAppButton />
          </span>

          <button
            type="button"
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-line bg-surface text-ink transition-colors hover:bg-canvas lg:hidden"
          >
            {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {open && (
        <div className="mx-auto mt-2 max-w-[1400px] rounded-3xl border border-line bg-surface p-3 shadow-xl lg:hidden">
          <nav className="flex flex-col" aria-label="Mobile landing page">
            {LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                className={cn(
                  'rounded-xl px-4 py-3 text-sm font-semibold text-ink-2 transition-colors hover:bg-canvas hover:text-ink'
                )}
              >
                {link.label}
              </a>
            ))}
          </nav>
          <div className="mt-2 grid gap-2 border-t border-line pt-3">
            <InstallAppButton
              tone="lime"
              label="Install the app"
              className="w-full"
            />
            {signedIn ? (
              <Link
                href={homePath}
                onClick={() => setOpen(false)}
                className="inline-flex items-center justify-center gap-1.5 rounded-full bg-ink px-4 py-2.5 text-sm font-semibold text-white"
              >
                Open console <ArrowUpRight className="h-4 w-4" />
              </Link>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <Link
                  href="/login"
                  onClick={() => setOpen(false)}
                  className="inline-flex items-center justify-center rounded-full border border-line-strong bg-surface px-4 py-2.5 text-sm font-semibold text-ink"
                >
                  Sign in
                </Link>
                <Link
                  href="/signup"
                  onClick={() => setOpen(false)}
                  className="inline-flex items-center justify-center rounded-full bg-ink px-4 py-2.5 text-sm font-semibold text-white"
                >
                  Create account
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
