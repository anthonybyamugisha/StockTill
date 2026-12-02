import { FormEvent, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Button } from '../../../shared/ui/Button';
import { Input } from '../../../shared/ui/Input';
import { toast } from '../../../shared/ui/toast';
import {
  BillingCycle,
  YEARLY_MONTHS_CHARGED,
  cycleLabel,
  formatUGX,
  planById,
  priceFor,
  yearlySaving,
} from '../lib/plans';
import {
  SubscriptionRecord,
  createSubscription,
  parseISODate,
  saveSubscription,
} from '../lib/subscription';

type MethodId = 'mtn' | 'airtel' | 'card';

interface PaymentMethodOption {
  id: MethodId;
  label: string;
  hint: string;
  initials: string;
  badgeClass: string;
}

const METHODS: PaymentMethodOption[] = [
  {
    id: 'mtn',
    label: 'MTN Mobile Money',
    hint: 'A prompt is sent to your phone',
    initials: 'MTN',
    badgeClass: 'bg-yellow-100 text-yellow-800',
  },
  {
    id: 'airtel',
    label: 'Airtel Money',
    hint: 'A prompt is sent to your phone',
    initials: 'AIR',
    badgeClass: 'bg-red-100 text-red-800',
  },
  {
    id: 'card',
    label: 'Card',
    hint: 'Visa or Mastercard',
    initials: 'CARD',
    badgeClass: 'bg-surface-100 text-surface-600',
  },
];

function normalizePhone(value: string): string {
  return value.replace(/\D/g, '').replace(/^256/, '0');
}

function formatDateLabel(isoDate: string): string {
  return parseISODate(isoDate).toLocaleDateString('en-UG', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

export function CheckoutPage() {
  const [searchParams] = useSearchParams();
  const plan = planById(searchParams.get('plan'));
  const cycle: BillingCycle = searchParams.get('cycle') === 'yearly' ? 'yearly' : 'monthly';

  const [businessName, setBusinessName] = useState('StockTill Demo Shop');
  const [email, setEmail] = useState('owner@stocktill.demo');
  const [method, setMethod] = useState<MethodId>('mtn');
  const [phone, setPhone] = useState('0772 000 123');
  const [phoneError, setPhoneError] = useState('');
  const [processing, setProcessing] = useState(false);
  const [record, setRecord] = useState<SubscriptionRecord | null>(null);

  const total = priceFor(plan, cycle);
  const saving = yearlySaving(plan);

  const handlePay = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (method !== 'card' && !/^07\d{8}$/.test(normalizePhone(phone))) {
      setPhoneError('Enter a valid Ugandan number, for example 0772 000 123');
      return;
    }
    setPhoneError('');
    setProcessing(true);

    const label = METHODS.find((option) => option.id === method)?.label ?? 'Card';
    const paymentMethod =
      method === 'card' ? `${label} · demo card` : `${label} · ${normalizePhone(phone)}`;

    window.setTimeout(() => {
      const created = createSubscription(plan.id, cycle, paymentMethod);
      saveSubscription(created);
      setRecord(created);
      setProcessing(false);
      toast.success('Subscription activated (demo)');
    }, 1200);
  };

  if (record) {
    return (
      <div className="mx-auto max-w-xl">
        <div className="card text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-green-100 text-success">
            <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h1 className="mt-4 text-xl font-semibold text-surface-700">Subscription active</h1>
          <p className="mt-1 text-sm text-surface-500">
            {plan.name} · {cycleLabel(record.cycle)} billing
          </p>

          <dl className="mt-5 space-y-2 rounded-lg bg-surface-50 p-4 text-left text-sm">
            <div className="flex items-center justify-between gap-4">
              <dt className="text-surface-400">Amount paid</dt>
              <dd className="font-medium text-surface-600">{formatUGX(total)}</dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-surface-400">Reference</dt>
              <dd className="font-mono text-xs text-surface-600">{record.reference}</dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-surface-400">Payment method</dt>
              <dd className="text-right text-surface-600">{record.paymentMethod}</dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-surface-400">Renews on</dt>
              <dd className="text-surface-600">{formatDateLabel(record.renewsAt)}</dd>
            </div>
          </dl>

          <p className="mt-3 text-xs text-surface-400">
            Demo checkout — no money moved and nothing was saved on the server.
          </p>

          <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-center">
            <Link to="/subscription" className="btn-primary">
              Go to my subscription
            </Link>
            <Link to="/" className="btn-secondary">
              Back to dashboard
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <Link to="/pricing" className="inline-flex items-center gap-1 text-sm text-primary-600 hover:underline">
        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
        </svg>
        Back to plans
      </Link>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <form onSubmit={handlePay} className="card space-y-5 lg:col-span-2">
          <div>
            <h1 className="text-xl font-semibold text-surface-700">Checkout</h1>
            <p className="text-sm text-surface-400">
              Confirm the shop details and how you want to pay for {plan.name.toLowerCase()}.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Shop name"
              value={businessName}
              onChange={(event) => setBusinessName(event.target.value)}
              placeholder="Your shop"
              required
            />
            <Input
              label="Billing email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="owner@example.com"
              required
            />
          </div>

          <div>
            <p className="label">Payment method</p>
            <div className="space-y-2" role="radiogroup" aria-label="Payment method">
              {METHODS.map((option) => {
                const selected = method === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setMethod(option.id)}
                    className={`flex w-full items-center gap-3 rounded-lg border px-3 py-3 text-left transition-colors ${
                      selected
                        ? 'border-primary-500 bg-primary-50'
                        : 'border-surface-200 bg-white hover:bg-surface-50'
                    }`}
                  >
                    <span className={`badge ${option.badgeClass}`}>{option.initials}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium text-surface-600">{option.label}</span>
                      <span className="block text-xs text-surface-400">{option.hint}</span>
                    </span>
                    <span
                      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                        selected ? 'border-primary-500' : 'border-surface-300'
                      }`}
                      aria-hidden="true"
                    >
                      {selected && <span className="h-2 w-2 rounded-full bg-primary-500" />}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {method === 'card' ? (
            <p className="rounded-lg bg-surface-50 px-3 py-2 text-xs text-surface-500">
              This demo never asks for card details and never charges a card.
            </p>
          ) : (
            <Input
              label="Mobile money number"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              error={phoneError}
              inputMode="tel"
              placeholder="0772 000 123"
            />
          )}

          <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
            Demonstration checkout: no payment is collected and no subscription is created on the
            server.
          </div>

          <Button type="submit" className="w-full" disabled={processing}>
            {processing ? 'Processing…' : `Pay ${formatUGX(total)}`}
          </Button>
        </form>

        <aside className="card h-fit space-y-4">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-surface-400">
            Order summary
          </h2>

          <div>
            <p className="text-base font-semibold text-surface-700">{plan.name}</p>
            <p className="text-xs text-surface-400">{plan.audience}</p>
          </div>

          <dl className="space-y-2 border-t border-surface-100 pt-3 text-sm">
            <div className="flex items-center justify-between gap-3">
              <dt className="text-surface-400">Billing</dt>
              <dd className="text-surface-600">{cycleLabel(cycle)}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-surface-400">Monthly price</dt>
              <dd className="text-surface-600">{formatUGX(plan.monthlyPrice)}</dd>
            </div>
            {cycle === 'yearly' && (
              <>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-surface-400">Months charged</dt>
                  <dd className="text-surface-600">{YEARLY_MONTHS_CHARGED} of 12</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-surface-400">Yearly discount</dt>
                  <dd className="font-medium text-success">−{formatUGX(saving)}</dd>
                </div>
              </>
            )}
            <div className="flex items-center justify-between gap-3 border-t border-surface-100 pt-3">
              <dt className="font-medium text-surface-600">Due today</dt>
              <dd className="text-lg font-semibold text-surface-700">{formatUGX(total)}</dd>
            </div>
          </dl>

          <p className="text-xs text-surface-400">
            Paid for one {cycle === 'yearly' ? 'year' : 'month'}.
            {cycle === 'monthly' && ` Yearly billing saves ${formatUGX(saving)}.`}
          </p>
        </aside>
      </div>
    </div>
  );
}
