'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Megaphone, X } from 'lucide-react';
import { Badge } from '@/components/ui';
import { DailyAnnouncement } from '@/lib/types';

export default function BroadcastPopup({
  announcement,
  routeLabel,
  busLabel,
  onClose,
}: {
  announcement: DailyAnnouncement;
  routeLabel?: string;
  busLabel?: string;
  onClose: () => void;
}) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    const timer = setTimeout(onClose, 12000);
    return () => clearTimeout(timer);
  }, [announcement.id, onClose]);

  if (!mounted) return null;

  return createPortal(
    <div
      className="fixed bottom-4 left-4 right-4 z-[1100] animate-fade-in sm:left-auto sm:right-6 sm:w-[360px]"
      role="alert"
      aria-live="assertive"
    >
      <div className="overflow-hidden rounded-xl border border-line bg-surface shadow-xl">
        <div className="flex items-center justify-between border-b border-line bg-[#0F172A] px-4 py-2.5 text-white">
          <div className="flex items-center gap-2">
            <Megaphone className="h-4 w-4" />
            <p className="num text-[10px] font-bold uppercase tracking-[0.12em] text-white/70">
              New notice from the transport office
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Dismiss notice"
            className="rounded p-0.5 text-white/70 transition-colors hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="p-4">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm font-bold text-ink">{announcement.title}</p>
            {announcement.route_id ? (
              <Badge tone="neutral">{routeLabel || 'Route'}</Badge>
            ) : (
              <Badge tone="neutral">All routes</Badge>
            )}
            {announcement.bus_id && <Badge tone="neutral">{busLabel || 'Bus'}</Badge>}
          </div>
          <p className="mt-1.5 text-sm text-ink-2">{announcement.message}</p>
        </div>
      </div>
    </div>,
    document.body
  );
}
