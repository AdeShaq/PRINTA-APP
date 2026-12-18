import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Sound + system notification + tab-title badge when a new job arrives.
 * Notifications only show if the printer turns them on (browser permission).
 */
export function useNewJobAlerts(pendingCount: number) {
  const [permission, setPermission] = useState<NotificationPermission | 'unsupported'>(
    typeof Notification === 'undefined' ? 'unsupported' : Notification.permission,
  );
  const audioCtx = useRef<AudioContext | null>(null);

  useEffect(() => {
    const base = 'PRINTA';
    document.title = pendingCount > 0 ? `(${pendingCount}) ${base}` : base;
    return () => { document.title = base; };
  }, [pendingCount]);

  const enable = useCallback(async () => {
    if (typeof Notification === 'undefined') return;
    // Creating the audio context inside a click lets it play later.
    audioCtx.current ??= new AudioContext();
    setPermission(await Notification.requestPermission());
  }, []);

  const beep = useCallback(() => {
    try {
      const ctx = audioCtx.current ?? (audioCtx.current = new AudioContext());
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = 880;
      gain.gain.setValueAtTime(0.0001, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.2, ctx.currentTime + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.4);
      osc.connect(gain).connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.45);
    } catch {
      // Autoplay restrictions: ignore.
    }
  }, []);

  const alertNewJob = useCallback((customerName: string, fileName: string) => {
    beep();
    if (permission === 'granted' && document.visibilityState !== 'visible') {
      try {
        new Notification('New print job', { body: `${customerName}: ${fileName}`, tag: 'printa-new-job' });
      } catch {
        // Some mobile browsers only allow notifications from a service worker.
      }
    }
  }, [beep, permission]);

  return { permission, enable, alertNewJob };
}
