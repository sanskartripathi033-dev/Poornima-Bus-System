import Link from 'next/link';
import { Bus, Home } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-canvas px-4">
      <div className="w-full max-w-md rounded-xl border border-line bg-surface p-8 text-center">
        <span className="mx-auto mb-4 flex h-11 w-11 items-center justify-center rounded-lg bg-ink text-white">
          <Bus className="h-5 w-5" />
        </span>
        <p className="num text-[10px] font-bold uppercase tracking-[0.16em] text-off">Error 404</p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-ink">Bus not found</h1>
        <p className="mt-2 text-sm text-ink-2">
          This page took a wrong turn. Return to your PU DigiBus console.
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex items-center gap-2 rounded-lg border border-ink bg-ink px-4 py-2.5 text-sm font-semibold text-white"
        >
          <Home className="h-4 w-4" /> Back to home
        </Link>
      </div>
    </div>
  );
}
