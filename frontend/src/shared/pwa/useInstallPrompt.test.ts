import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  captureInstallPrompt,
  clearCapturedInstallPrompt,
  detectInstallPlatform,
  getCapturedInstallPrompt,
  INSTALL_COMPLETE_KEY,
  INSTALL_COOLDOWN_MS,
  isDismissedRecently,
  isMobileInstallTarget,
  isStandaloneMode,
  parseTimestamp,
  shouldOfferInstall,
} from './useInstallPrompt';

describe('detectInstallPlatform', () => {
  it('detects iPhones and iPads', () => {
    expect(detectInstallPlatform('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)')).toBe(
      'ios',
    );
    expect(detectInstallPlatform('Mozilla/5.0 (iPad; CPU OS 16_0 like Mac OS X)')).toBe('ios');
  });

  it('detects iPadOS in desktop mode by its touch points', () => {
    expect(
      detectInstallPlatform(
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15',
        5,
      ),
    ).toBe('ios');
  });

  it('detects Android and treats a desktop browser as other', () => {
    expect(detectInstallPlatform('Mozilla/5.0 (Linux; Android 14; Pixel 8)')).toBe('android');
    expect(detectInstallPlatform('Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 0)).toBe('other');
  });
});

describe('isMobileInstallTarget', () => {
  it('always targets phones and tablets', () => {
    expect(isMobileInstallTarget({ width: 1200, maxTouchPoints: 5, platform: 'ios' })).toBe(true);
    expect(isMobileInstallTarget({ width: 1200, maxTouchPoints: 5, platform: 'android' })).toBe(
      true,
    );
  });

  it('only targets a desktop when it is narrow and touch-capable', () => {
    expect(isMobileInstallTarget({ width: 375, maxTouchPoints: 0, platform: 'other' })).toBe(false);
    expect(isMobileInstallTarget({ width: 375, maxTouchPoints: 5, platform: 'other' })).toBe(true);
    expect(isMobileInstallTarget({ width: 1280, maxTouchPoints: 5, platform: 'other' })).toBe(false);
  });
});

describe('isStandaloneMode', () => {
  it('accepts either the display mode or the legacy iOS flag', () => {
    expect(isStandaloneMode(true, false)).toBe(true);
    expect(isStandaloneMode(false, true)).toBe(true);
    expect(isStandaloneMode(false, false)).toBe(false);
  });
});

describe('parseTimestamp', () => {
  it('reads a stored timestamp and rejects empty or invalid values', () => {
    expect(parseTimestamp('1700000000000')).toBe(1700000000000);
    expect(parseTimestamp(null)).toBeNull();
    expect(parseTimestamp('')).toBeNull();
    expect(parseTimestamp('not-a-number')).toBeNull();
  });
});

describe('isDismissedRecently', () => {
  const now = 1_700_000_000_000;

  it('is false when the prompt was never dismissed', () => {
    expect(isDismissedRecently(null, now)).toBe(false);
  });

  it('is true inside the cooldown window and false once it passes', () => {
    expect(isDismissedRecently(now - 1000, now)).toBe(true);
    expect(isDismissedRecently(now - INSTALL_COOLDOWN_MS, now)).toBe(false);
    expect(isDismissedRecently(now - INSTALL_COOLDOWN_MS - 1, now)).toBe(false);
  });

  it('ignores a dismissal timestamp from the future', () => {
    expect(isDismissedRecently(now + 1000, now)).toBe(false);
  });
});

describe('shouldOfferInstall', () => {
  const base = {
    standalone: false,
    installed: false,
    mobile: true,
    dismissedAt: null,
    now: 1_700_000_000_000,
  };

  it('offers the prompt on a fresh mobile visit', () => {
    expect(shouldOfferInstall(base)).toBe(true);
  });

  it('never offers it when already installed or running standalone', () => {
    expect(shouldOfferInstall({ ...base, standalone: true })).toBe(false);
    expect(shouldOfferInstall({ ...base, installed: true })).toBe(false);
  });

  it('does not offer it on desktop', () => {
    expect(shouldOfferInstall({ ...base, mobile: false })).toBe(false);
  });

  it('stays quiet during the dismissal cooldown', () => {
    expect(shouldOfferInstall({ ...base, dismissedAt: base.now - 1000 })).toBe(false);
    expect(
      shouldOfferInstall({
        ...base,
        dismissedAt: base.now - INSTALL_COOLDOWN_MS - 1,
      }),
    ).toBe(true);
  });
});

type MockInstallEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
};

function installEvent(): MockInstallEvent {
  const event = new Event('beforeinstallprompt') as MockInstallEvent;
  event.prompt = vi.fn().mockResolvedValue(undefined);
  event.userChoice = Promise.resolve({ outcome: 'accepted', platform: 'android' });
  return event;
}

describe('install prompt capture', () => {
  afterEach(() => {
    clearCapturedInstallPrompt();
    localStorage.clear();
  });

  it('keeps a beforeinstallprompt event so the Install button can use it', () => {
    captureInstallPrompt();
    const event = installEvent();

    window.dispatchEvent(event);

    expect(getCapturedInstallPrompt()).toBe(event);
  });

  it('clears the event once the app is installed', () => {
    captureInstallPrompt();
    window.dispatchEvent(installEvent());

    window.dispatchEvent(new Event('appinstalled'));

    expect(getCapturedInstallPrompt()).toBeNull();
    expect(localStorage.getItem(INSTALL_COMPLETE_KEY)).toBe('1');
  });
});
