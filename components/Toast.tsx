'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';

export interface ToastState {
  message: string;
  tone: 'ok' | 'bad';
}

export function useToast() {
  const [toast, setToast] = useState<ToastState | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const show = useCallback((message: string, tone: 'ok' | 'bad' = 'ok') => {
    setToast({ message, tone });
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setToast(null), 4000);
  }, []);

  useEffect(
    () => () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    },
    []
  );

  return { toast, show, clear: () => setToast(null) };
}

export function ToastView({ toast, onClose }: { toast: ToastState | null; onClose: () => void }) {
  if (!toast) return null;
  const bad = toast.tone === 'bad';
  return (
    <div className="fixed right-4 top-4 z-[1100] max-w-[340px] animate-fade-in sm:right-6 sm:top-5">
      <div
        className={`flex items-start gap-2.5 rounded-lg border px-4 py-3 shadow-lg ${
          bad ? 'border-bad/30 bg-surface text-bad' : 'border-ok/30 bg-surface text-ink'
        }`}
        role="status"
      >
        {bad ? (
          <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0 text-bad" />
        ) : (
          <CheckCircle2 className="mt-0.5 h-4 w-4 flex-shrink-0 text-ok" />
        )}
        <p className="flex-1 text-sm font-medium">{toast.message}</p>
        <button type="button" onClick={onClose} aria-label="Dismiss" className="text-off hover:text-ink">
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

export function errorText(error: unknown): string {
  if (error instanceof Error) {
    if (error.message.includes('permission-denied') || error.message.includes('Missing or insufficient permissions')) {
      return 'Permission denied. Check your role and Firestore rules.';
    }
    return error.message;
  }
  return 'Something went wrong.';
}
