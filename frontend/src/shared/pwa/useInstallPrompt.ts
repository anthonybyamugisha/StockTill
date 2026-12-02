import { useCallback, useEffect, useState } from 'react';

export const MOBILE_BREAKPOINT = 768;
export const INSTALL_DISMISS_KEY = 'stocktill.install-prompt.dismissed-at';
export const INSTALL_COMPLETE_KEY = 'stocktill.install-prompt.installed';
/** How long to stay quiet after the user declines the prompt. */
export const INSTALL_COOLDOWN_MS = 14 * 24 * 60 * 60 * 1000;
/** Give the browser a moment to fire `beforeinstallprompt` before opening. */
export const INSTALL_PROMPT_DELAY_MS = 1500;

export type InstallPlatform = 'ios' | 'android' | 'other';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

interface NavigatorWithStandalone extends Navigator {
  standalone?: boolean;
}

/**
 * Phones are detected from the user agent so a phone in landscape (which is
 * wider than the mobile breakpoint) still gets the prompt. Desktops only
 * qualify when the window is narrow and touch is available.
 */
export function isMobileInstallTarget(options: {
  width: number;
  maxTouchPoints: number;
  platform: InstallPlatform;
}): boolean {
  if (options.platform !== 'other') return true;
  return options.maxTouchPoints > 0 && options.width < MOBILE_BREAKPOINT;
}

export function detectInstallPlatform(userAgent: string, maxTouchPoints = 0): InstallPlatform {
  const ua = userAgent.toLowerCase();
  const ipadDesktopMode = ua.includes('macintosh') && maxTouchPoints > 1;
  if (/iphone|ipad|ipod/.test(ua) || ipadDesktopMode) return 'ios';
  if (ua.includes('android')) return 'android';
  return 'other';
}

export function isStandaloneMode(displayModeMatches: boolean, navigatorStandalone: boolean): boolean {
  return displayModeMatches || navigatorStandalone;
}

export function parseTimestamp(value: string | null): number | null {
  if (value === null || value.trim() === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export function isDismissedRecently(
  dismissedAt: number | null,
  now: number,
  cooldownMs = INSTALL_COOLDOWN_MS,
): boolean {
  if (dismissedAt === null || !Number.isFinite(dismissedAt)) return false;
  return now >= dismissedAt && now - dismissedAt < cooldownMs;
}

export function shouldOfferInstall(options: {
  standalone: boolean;
  installed: boolean;
  mobile: boolean;
  dismissedAt: number | null;
  now: number;
  cooldownMs?: number;
}): boolean {
  if (options.standalone || options.installed || !options.mobile) return false;
  return !isDismissedRecently(options.dismissedAt, options.now, options.cooldownMs);
}

function readStorage(key: string): string | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string): void {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(key, value);
  } catch {
    // Private mode or disabled storage: the prompt simply shows again later.
  }
}

export interface UseInstallPromptOptions {
  cooldownMs?: number;
  delayMs?: number;
  now?: () => number;
}

export interface UseInstallPromptResult {
  isOpen: boolean;
  platform: InstallPlatform;
  canPrompt: boolean;
  install: () => Promise<void>;
  dismiss: () => void;
}

export function useInstallPrompt(options: UseInstallPromptOptions = {}): UseInstallPromptResult {
  const { cooldownMs = INSTALL_COOLDOWN_MS, delayMs = INSTALL_PROMPT_DELAY_MS, now = Date.now } =
    options;
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [platform, setPlatform] = useState<InstallPlatform>('other');
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const standalone = isStandaloneMode(
      window.matchMedia?.('(display-mode: standalone)').matches ?? false,
      (navigator as NavigatorWithStandalone).standalone === true,
    );
    const installed = readStorage(INSTALL_COMPLETE_KEY) === '1';
    if (standalone || installed) return;

    const detected = detectInstallPlatform(navigator.userAgent, navigator.maxTouchPoints ?? 0);
    setPlatform(detected);

    const mobile = isMobileInstallTarget({
      width: window.innerWidth,
      maxTouchPoints: navigator.maxTouchPoints ?? 0,
      platform: detected,
    });
    if (!mobile) return;

    let cancelled = false;
    const timer = window.setTimeout(() => {
      if (cancelled) return;
      const dismissedAt = parseTimestamp(readStorage(INSTALL_DISMISS_KEY));
      if (shouldOfferInstall({ standalone, installed, mobile, dismissedAt, now: now(), cooldownMs })) {
        setIsOpen(true);
      }
    }, delayMs);

    const onBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      writeStorage(INSTALL_COMPLETE_KEY, '1');
      setDeferredPrompt(null);
      setIsOpen(false);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt);
    window.addEventListener('appinstalled', onInstalled);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, [cooldownMs, delayMs, now]);

  const dismiss = useCallback(() => {
    writeStorage(INSTALL_DISMISS_KEY, String(now()));
    setIsOpen(false);
  }, [now]);

  const install = useCallback(async () => {
    if (!deferredPrompt) return;
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        writeStorage(INSTALL_COMPLETE_KEY, '1');
        setIsOpen(false);
      } else {
        dismiss();
      }
    } catch {
      // The browser can reject the prompt if it was already used or is blocked.
    } finally {
      setDeferredPrompt(null);
    }
  }, [deferredPrompt, dismiss]);

  return { isOpen, platform, canPrompt: deferredPrompt !== null, install, dismiss };
}
