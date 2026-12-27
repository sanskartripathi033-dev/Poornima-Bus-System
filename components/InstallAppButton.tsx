'use client';

import { useEffect, useState } from 'react';
import { Check, Download, Share, Smartphone } from 'lucide-react';
import { Modal, cn } from './ui';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

type Platform = 'ios' | 'android' | 'desktop';

const STEPS: Record<Platform, { title: string; icon: typeof Smartphone; lines: string[] }> = {
  android: {
    title: 'On Android with Chrome',
    icon: Smartphone,
    lines: [
      'Open the Chrome menu (three dots).',
      'Tap “Install app” or “Add to Home screen”.',
      'Tap “Install” to confirm.',
    ],
  },
  ios: {
    title: 'On iPhone or iPad with Safari',
    icon: Share,
    lines: [
      'Open this page in Safari.',
      'Tap the Share button.',
      'Tap “Add to Home Screen”, then “Add”.',
    ],
  },
  desktop: {
    title: 'On a computer',
    icon: Download,
    lines: [
      'Look for the install icon in the address bar.',
      'Or open the browser menu and choose “Install page as app”.',
      'In Chrome: Cast, save and share → Install page as app.',
    ],
  },
};

function detectPlatform(): Platform {
  const ua = navigator.userAgent;
  if (/iphone|ipad|ipod/i.test(ua)) return 'ios';
  if (/android/i.test(ua)) return 'android';
  return 'desktop';
}

export default function InstallAppButton({
  tone = 'ink',
  size = 'md',
  label = 'Install app',
  className,
}: {
  tone?: 'ink' | 'lime' | 'outline' | 'white';
  size?: 'md' | 'lg';
  label?: string;
  className?: string;
}) {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [platform, setPlatform] = useState<Platform>('desktop');

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setDeferred(null);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const handleClick = async () => {
    if (deferred) {
      await deferred.prompt();
      const choice = await deferred.userChoice;
      if (choice.outcome === 'accepted') setDeferred(null);
      return;
    }
    setPlatform(detectPlatform());
    setHelpOpen(true);
  };

  const tones = {
    ink: 'bg-ink text-white hover:bg-ink/90',
    lime: 'bg-lime text-ink hover:brightness-95',
    outline: 'border border-line-strong bg-surface text-ink hover:border-ink',
    white: 'bg-white text-ink hover:bg-white/90',
  };

  const active = STEPS[platform];

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        className={cn(
          'inline-flex items-center justify-center gap-2 rounded-full font-semibold transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/25 focus-visible:ring-offset-2',
          size === 'lg' ? 'px-6 py-3 text-sm sm:text-base' : 'px-4 py-2 text-sm',
          tones[tone],
          className
        )}
      >
        {installed ? <Check className="h-4 w-4" /> : <Download className="h-4 w-4" />}
        {installed ? 'App installed' : label}
      </button>

      <Modal open={helpOpen} title="Install PU DigiBus" onClose={() => setHelpOpen(false)}>
        <div className="space-y-5">
          <p className="text-sm leading-relaxed text-ink-2">
            Add PU DigiBus to your device. It opens like a normal app and sits on your home screen.
          </p>

          <div className="flex gap-2">
            {(['android', 'ios', 'desktop'] as Platform[]).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPlatform(p)}
                className={cn(
                  'rounded-full border px-3 py-1.5 text-xs font-semibold capitalize transition-colors',
                  platform === p
                    ? 'border-ink bg-ink text-white'
                    : 'border-line bg-surface text-ink-2 hover:border-line-strong hover:text-ink'
                )}
              >
                {p === 'ios' ? 'iPhone' : p}
              </button>
            ))}
          </div>

          <div className="rounded-xl border border-line bg-canvas p-4">
            <p className="mb-3 flex items-center gap-2 text-sm font-bold text-ink">
              <active.icon className="h-4 w-4" /> {active.title}
            </p>
            <ol className="space-y-2">
              {active.lines.map((line, i) => (
                <li key={line} className="flex items-start gap-3 text-sm text-ink-2">
                  <span className="num mt-0.5 flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full bg-lime text-[10px] font-bold text-ink">
                    {i + 1}
                  </span>
                  {line}
                </li>
              ))}
            </ol>
          </div>

          <p className="text-xs leading-relaxed text-off">
            If you do not see an install option, open the published HTTPS link in Chrome or Safari.
            You can still sign in from the browser at any time.
          </p>
        </div>
      </Modal>
    </>
  );
}
