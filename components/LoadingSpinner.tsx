'use client';

import { Loader2 } from 'lucide-react';

export default function LoadingSpinner({ text = 'Loading...' }: { text?: string }) {
  return (
    <div className="flex min-h-[60dvh] flex-col items-center justify-center gap-3">
      <Loader2 className="h-5 w-5 animate-spin text-ink" />
      <p className="num text-[11px] font-bold uppercase tracking-[0.16em] text-off">{text}</p>
    </div>
  );
}
