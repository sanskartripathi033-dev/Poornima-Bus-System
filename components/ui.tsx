'use client';

import { ReactNode, ButtonHTMLAttributes, InputHTMLAttributes, SelectHTMLAttributes, TextareaHTMLAttributes, useEffect } from 'react';
import { X } from 'lucide-react';

export function cn(...classes: (string | false | null | undefined)[]): string {
  return classes.filter(Boolean).join(' ');
}

export const inputClass =
  'w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink placeholder:text-off/70 outline-none transition-colors focus:border-ink focus:ring-2 focus:ring-ink/10 disabled:bg-canvas disabled:text-off';

export const labelClass =
  'mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-2';

export function Field({
  label,
  htmlFor,
  hint,
  error,
  children,
}: {
  label: string;
  htmlFor?: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className={labelClass}>
        {label}
      </label>
      {children}
      {hint && !error && <p className="mt-1 text-xs text-off">{hint}</p>}
      {error && <p className="mt-1 text-xs font-medium text-bad">{error}</p>}
    </div>
  );
}

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cn(inputClass, props.className)} />;
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={cn(inputClass, 'pr-8', props.className)} />;
}

export function Textarea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={cn(inputClass, 'min-h-[80px]', props.className)} />;
}

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost' | 'ok';

const buttonVariants: Record<Variant, string> = {
  primary: 'bg-ink text-white hover:bg-ink/90 border border-ink',
  secondary: 'bg-surface text-ink border border-line hover:border-line-strong hover:bg-canvas',
  danger: 'bg-bad text-white border border-bad hover:bg-bad/90',
  ok: 'bg-ok text-white border border-ok hover:bg-ok/90',
  ghost: 'bg-transparent text-ink-2 border border-transparent hover:bg-canvas hover:text-ink',
};

export function Button({
  variant = 'primary',
  size = 'md',
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: 'sm' | 'md' }) {
  return (
    <button
      {...props}
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-lg font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/20',
        size === 'sm' ? 'px-2.5 py-1.5 text-xs' : 'px-4 py-2 text-sm',
        buttonVariants[variant],
        className
      )}
    />
  );
}

type BadgeTone = 'ok' | 'warn' | 'bad' | 'off' | 'neutral';

const badgeTones: Record<BadgeTone, string> = {
  ok: 'border-ok/25 bg-ok/10 text-ok-strong',
  warn: 'border-warn/25 bg-warn/10 text-warn',
  bad: 'border-bad/25 bg-bad/10 text-bad',
  off: 'border-line bg-canvas text-off',
  neutral: 'border-line bg-surface text-ink-2',
};

export function Badge({
  tone = 'neutral',
  children,
  className,
}: {
  tone?: BadgeTone;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.08em]',
        badgeTones[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

export function Card({
  children,
  className,
  as: Tag = 'div',
}: {
  children: ReactNode;
  className?: string;
  as?: 'div' | 'section' | 'article';
}) {
  return <Tag className={cn('rounded-xl border border-line bg-surface', className)}>{children}</Tag>;
}

export function SectionHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        {eyebrow && (
          <p className="num mb-1 text-[10px] font-bold uppercase tracking-[0.16em] text-off">{eyebrow}</p>
        )}
        <h1 className="text-2xl font-extrabold tracking-tight text-ink sm:text-[28px]">{title}</h1>
        {description && <p className="mt-1 text-sm text-ink-2">{description}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Modal({
  open,
  title,
  onClose,
  children,
  widthClass = 'max-w-lg',
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  widthClass?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-[1000] flex items-center justify-center bg-ink/40 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={cn('max-h-[90dvh] w-full overflow-y-auto rounded-xl border border-line bg-surface shadow-xl', widthClass)}>
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-line bg-surface px-5 py-3.5">
          <h2 className="text-sm font-bold text-ink">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-off transition-colors hover:bg-canvas hover:text-ink"
            aria-label="Close dialog"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
}: {
  icon?: ReactNode;
  title: string;
  description?: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-line bg-surface px-6 py-12 text-center">
      {icon && <div className="mb-3 text-off">{icon}</div>}
      <p className="text-sm font-bold text-ink">{title}</p>
      {description && <p className="mt-1 max-w-sm text-xs text-ink-2">{description}</p>}
    </div>
  );
}

export function InlineNotice({
  tone = 'neutral',
  title,
  children,
}: {
  tone?: 'ok' | 'warn' | 'bad' | 'neutral';
  title?: string;
  children: ReactNode;
}) {
  const tones = {
    ok: 'border-ok/25 bg-ok/5 text-ink',
    warn: 'border-warn/30 bg-warn/5 text-ink',
    bad: 'border-bad/25 bg-bad/5 text-ink',
    neutral: 'border-line bg-canvas text-ink',
  };
  return (
    <div className={cn('rounded-lg border px-4 py-3 text-sm', tones[tone])}>
      {title && <p className="mb-0.5 text-xs font-bold uppercase tracking-[0.08em]">{title}</p>}
      <div className="text-sm text-ink-2">{children}</div>
    </div>
  );
}
