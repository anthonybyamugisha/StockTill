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

function IosSteps() {
  return (
    <ol className="mt-3 space-y-3 text-sm text-surface-600">
      <li className="flex gap-3">
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary-50 text-xs font-semibold text-primary-600">
          1
        </span>
        <span>
          Tap the Share button <ShareIcon /> in Safari&apos;s toolbar.
        </span>
      </li>
      <li className="flex gap-3">
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary-50 text-xs font-semibold text-primary-600">
          2
        </span>
        <span>
          Scroll down and tap <strong>Add to Home Screen</strong>.
        </span>
      </li>
      <li className="flex gap-3">
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary-50 text-xs font-semibold text-primary-600">
          3
        </span>
        <span>
          Tap <strong>Add</strong>. StockTill will appear on your home screen like an app.
        </span>
      </li>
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

function Content({ platform }: { platform: InstallPlatform }) {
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
      {platform === 'ios' ? <IosSteps /> : <GenericSteps />}
    </div>
  );
}

export function InstallAppPrompt() {
  const { isOpen, platform, canPrompt, install, dismiss } = useInstallPrompt();

  return (
    <Modal
      isOpen={isOpen}
      onClose={dismiss}
      title="Install StockTill"
      size="sm"
      footer={
        <>
          {canPrompt && (
            <Button variant="secondary" type="button" onClick={dismiss}>
              Not now
            </Button>
          )}
          {canPrompt ? (
            <Button variant="primary" type="button" onClick={() => void install()}>
              Install app
            </Button>
          ) : (
            <Button variant="primary" type="button" onClick={dismiss}>
              Got it
            </Button>
          )}
        </>
      }
    >
      <Content platform={platform} />
    </Modal>
  );
}
