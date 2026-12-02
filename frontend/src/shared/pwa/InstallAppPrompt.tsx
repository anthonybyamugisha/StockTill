import { useState, type ReactNode } from 'react';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { useInstallPrompt, type InstallPlatform } from './useInstallPrompt';

function ShareIcon() {
  return (
    <svg
      className="inline h-4 w-4 align-[-2px]"
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      aria-hidden="true"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.75}
        d="M12 16V4m0 0l-3.5 3.5M12 4l3.5 3.5M5 12v6a2 2 0 002 2h10a2 2 0 002-2v-6"
      />
    </svg>
  );
}

function MenuIcon() {
  return (
    <svg
      className="inline h-4 w-4 align-[-2px]"
      fill="currentColor"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <circle cx="12" cy="5" r="1.75" />
      <circle cx="12" cy="12" r="1.75" />
      <circle cx="12" cy="19" r="1.75" />
    </svg>
  );
}

function Step({ number, children }: { number: number; children: ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary-50 text-xs font-semibold text-primary-600">
        {number}
      </span>
      <span>{children}</span>
    </li>
  );
}

function IosSteps() {
  return (
    <ol className="mt-3 space-y-3 text-sm text-surface-600">
      <Step number={1}>
        Tap the Share button <ShareIcon /> in Safari&apos;s toolbar.
      </Step>
      <Step number={2}>
        Scroll down and tap <strong>Add to Home Screen</strong>.
      </Step>
      <Step number={3}>
        Tap <strong>Add</strong>. StockTill will appear on your home screen like an app.
      </Step>
    </ol>
  );
}

function GenericSteps() {
  return (
    <p className="mt-3 text-sm text-surface-600">
      Open your browser menu <MenuIcon /> and choose <strong>Install app</strong> or{' '}
      <strong>Add to Home Screen</strong>.
    </p>
  );
}

function Content({
  platform,
  canPrompt,
  installUnavailable,
}: {
  platform: InstallPlatform;
  canPrompt: boolean;
  installUnavailable: boolean;
}) {
  return (
    <div className="text-sm text-surface-600">
      <div className="flex items-center gap-3">
        <img
          src="/icon-192.png"
          alt=""
          className="h-12 w-12 shrink-0 rounded-xl border border-surface-100"
        />
        <p>
          Install <strong>StockTill</strong> on this device for one-tap access from your home
          screen, without opening a browser first.
        </p>
      </div>
      {canPrompt ? (
        <p className="mt-3 text-sm text-surface-500">
          Tap <strong>Install app</strong> below, then confirm the prompt from your browser.
        </p>
      ) : platform === 'ios' ? (
        <IosSteps />
      ) : (
        <GenericSteps />
      )}
      {installUnavailable && !canPrompt && (
        <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
          The install dialog did not open. Open Chrome&apos;s menu <MenuIcon /> and choose{' '}
          <strong>Install app</strong> or <strong>Add to Home screen</strong>. If you do not see
          it, reload this page once and try again.
        </p>
      )}
    </div>
  );
}

export function InstallAppPrompt() {
  const { isOpen, platform, canPrompt, install, dismiss } = useInstallPrompt();
  const [installUnavailable, setInstallUnavailable] = useState(false);

  async function handleInstall() {
    const started = await install();
    setInstallUnavailable(!started);
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={dismiss}
      title="Install StockTill"
      size="sm"
      footer={
        <>
          {platform === 'ios' ? (
            <Button variant="primary" type="button" onClick={dismiss}>
              Got it
            </Button>
          ) : (
            <>
              <Button variant="secondary" type="button" onClick={dismiss}>
                Not now
              </Button>
              <Button variant="primary" type="button" onClick={() => void handleInstall()}>
                Install app
              </Button>
            </>
          )}
        </>
      }
    >
      <Content
        platform={platform}
        canPrompt={canPrompt}
        installUnavailable={installUnavailable}
      />
    </Modal>
  );
}
