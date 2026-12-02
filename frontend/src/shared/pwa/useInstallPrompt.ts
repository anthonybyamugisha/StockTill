import { useCallback, useEffect, useState } from 'react';

export const MOBILE_BREAKPOINT = 768;
export const INSTALL_DISMISS_KEY = 'stocktill.install-prompt.dismissed-at';
export const INSTALL_COMPLETE_KEY = 'stocktill.install-prompt.installed';
/** How long to stay quiet after the user declines the prompt. */
export const INSTALL_COOLDOWN_MS = 14 * 24 * 60 * 60 * 1000;
/** Give the browser a moment to fire `beforeinstallprompt` before opening. */
export const INSTALL_PROMPT_DELAY_MS = 1500;
/** Browsers that may fire the event late get a longer grace period first. */
export const INSTALL_FALLBACK_DELAY_MS = 6000;

export type InstallPlatform = 'ios' | 'android' | 'other';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

declare global {
  interface Window {
    __stocktillDeferredInstallPrompt?: BeforeInstallPromptEvent | null;
  }
}

type InstallPromptListener = (prompt: BeforeInstallPromptEvent | null) => void;

let capturedPrompt: BeforeInstallPromptEvent | null = null;
let captureBound = false;
const installPromptListeners = new Set<InstallPromptListener>();

/**
 * Chrome fires `beforeinstallprompt` only once, and it can fire while the app
 * is still checking the session (before the prompt component mounts). Capture
 * it as early as possible so the Install button can actually trigger it.
 */
export function captureInstallPrompt(): void {
  if (captureBound || typeof window === 'undefined') return;
  captureBound = true;

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    capturedPrompt = event as BeforeInstallPromptEvent;
    window.__stocktillDeferredInstallPrompt = capturedPrompt;
    for (const listener of installPromptListeners) listener(capturedPrompt);
  });

  window.addEventListener('appinstalled', () => {
    capturedPrompt = null;
    window.__stocktillDeferredInstallPrompt = null;
    writeStorage(INSTALL_COMPLETE_KEY, '1');
    for (const listener of installPromptListeners) listener(null);
  });
}

export function getCapturedInstallPrompt(): BeforeInstallPromptEvent | null {
  if (capturedPrompt) return capturedPrompt;
  // The inline script in index.html may have caught the event even earlier.
  return typeof window === 'undefined' ? null : (window.__stocktillDeferredInstallPrompt ?? null);
}

export function clearCapturedInstallPrompt(): void {
  capturedPrompt = null;
  if (typeof window !== 'undefined') window.__stocktillDeferredInstallPrompt = null;
}

function subscribeToInstallPrompt(listener: InstallPromptListener): () => void {
  installPromptListeners.add(listener);
  return () => {
    installPromptListeners.delete(listener);
  };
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
  fallbackDelayMs?: number;
  now?: () => number;
}

export interface UseInstallPromptResult {
  isOpen: boolean;
  platform: InstallPlatform;
  canPrompt: boolean;
  /** Returns false when the browser has not supplied an install prompt yet. */
  install: () => Promise<boolean>;
  dismiss: () => void;
}

export function useInstallPrompt(options: UseInstallPromptOptions = {}): UseInstallPromptResult {
  const {
    cooldownMs = INSTALL_COOLDOWN_MS,
    delayMs = INSTALL_PROMPT_DELAY_MS,
    fallbackDelayMs = INSTALL_FALLBACK_DELAY_MS,
    now = Date.now,
  } = options;
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(() =>
    getCapturedInstallPrompt(),
  );
  const [platform, setPlatform] = useState<InstallPlatform>('other');
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    captureInstallPrompt();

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

    const openIfAllowed = () => {
      const dismissedAt = parseTimestamp(readStorage(INSTALL_DISMISS_KEY));
      if (shouldOfferInstall({ standalone, installed, mobile, dismissedAt, now: now(), cooldownMs })) {
        setIsOpen(true);
      }
    };

    // Chrome decides when `beforeinstallprompt` is available, so open as soon
    // as it arrives. That guarantees the Install button can trigger the real
    // browser prompt. iOS never fires it, and unsupported browsers may never
    // fire it, so fall back to showing the manual instructions after a wait.
    if (getCapturedInstallPrompt()) openIfAllowed();

    const fallbackTimer = window.setTimeout(
      openIfAllowed,
      detected === 'ios' ? delayMs : fallbackDelayMs,
    );

    const unsubscribe = subscribeToInstallPrompt((prompt) => {
      setDeferredPrompt(prompt);
      if (prompt) openIfAllowed();
    });
    const onInstalled = () => setIsOpen(false);

    window.addEventListener('appinstalled', onInstalled);

    return () => {
      unsubscribe();
      window.clearTimeout(fallbackTimer);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, [cooldownMs, delayMs, fallbackDelayMs, now]);

  const dismiss = useCallback(() => {
    writeStorage(INSTALL_DISMISS_KEY, String(now()));
    setIsOpen(false);
  }, [now]);

  const install = useCallback(async (): Promise<boolean> => {
    const promptEvent = deferredPrompt ?? getCapturedInstallPrompt();
    if (!promptEvent) return false;
    try {
      await promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      if (choice.outcome === 'accepted') {
        writeStorage(INSTALL_COMPLETE_KEY, '1');
        setIsOpen(false);
      } else {
        dismiss();
      }
      return true;
    } catch {
      // The browser can reject the prompt if it was already used or is blocked.
      return false;
    } finally {
      clearCapturedInstallPrompt();
      setDeferredPrompt(null);
    }
  }, [deferredPrompt, dismiss]);

  return { isOpen, platform, canPrompt: deferredPrompt !== null, install, dismiss };
}
