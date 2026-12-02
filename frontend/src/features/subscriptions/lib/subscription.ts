import {
  BillingCycle,
  Plan,
  PlanId,
  planById,
  priceFor,
} from './plans';

export type SubscriptionStatus = 'active' | 'cancelled';

export interface SubscriptionRecord {
  id: string;
  planId: PlanId;
  cycle: BillingCycle;
  status: SubscriptionStatus;
  startedAt: string;
  renewsAt: string;
  reference: string;
  paymentMethod: string;
}

export interface DemoInvoice {
  id: string;
  issuedAt: string;
  planId: PlanId;
  cycle: BillingCycle;
  amount: number;
  status: 'Paid';
}

export interface UsageMetric {
  label: string;
  used: number;
  limit: number | null;
  unit: string;
}

/**
 * Subscriptions are a demonstration only: nothing is sent to the API. The
 * chosen plan is kept in localStorage so the checkout flow feels continuous.
 */
const STORAGE_KEY = 'stocktill.demo-subscription';

const DEMO_USAGE: Record<PlanId, { tills: number; users: number; products: number; storageGb: number }> = {
  small: { tills: 1, users: 2, products: 420, storageGb: 1.8 },
  medium: { tills: 2, users: 5, products: 1_240, storageGb: 6.4 },
  supermarket: { tills: 4, users: 12, products: 3_860, storageGb: 24 },
};

function toISODate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseISODate(value: string): Date {
  const [year = 1970, month = 1, day = 1] = value.split('-').map(Number);
  return new Date(year, month - 1, day);
}

function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

function addMonths(date: Date, months: number): Date {
  const next = new Date(date);
  next.setMonth(next.getMonth() + months);
  return next;
}

function newReference(): string {
  const random = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `ST-${new Date().getFullYear()}-${random}`;
}

export function demoSubscription(): SubscriptionRecord {
  const now = new Date();
  return {
    id: 'sub-demo-0001',
    planId: 'medium',
    cycle: 'monthly',
    status: 'active',
    startedAt: toISODate(addDays(now, -46)),
    renewsAt: toISODate(addDays(now, 14)),
    reference: 'ST-2026-DEMO',
    paymentMethod: 'MTN Mobile Money · 0772 000 123',
  };
}

function isSubscriptionRecord(value: unknown): value is SubscriptionRecord {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Partial<SubscriptionRecord>;
  return (
    typeof candidate.id === 'string' &&
    (candidate.planId === 'small' ||
      candidate.planId === 'medium' ||
      candidate.planId === 'supermarket') &&
    (candidate.cycle === 'monthly' || candidate.cycle === 'yearly') &&
    (candidate.status === 'active' || candidate.status === 'cancelled') &&
    typeof candidate.startedAt === 'string' &&
    typeof candidate.renewsAt === 'string' &&
    typeof candidate.reference === 'string' &&
    typeof candidate.paymentMethod === 'string'
  );
}

export function readSubscription(): SubscriptionRecord {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return demoSubscription();
    const parsed: unknown = JSON.parse(raw);
    return isSubscriptionRecord(parsed) ? parsed : demoSubscription();
  } catch {
    return demoSubscription();
  }
}

export function saveSubscription(record: SubscriptionRecord): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(record));
  } catch {
    // A demo does not need to survive storage being disabled.
  }
}

export function createSubscription(
  planId: PlanId,
  cycle: BillingCycle,
  paymentMethod: string,
): SubscriptionRecord {
  const now = new Date();
  return {
    id: `sub-${Date.now().toString(36)}`,
    planId,
    cycle,
    status: 'active',
    startedAt: toISODate(now),
    renewsAt: toISODate(addMonths(now, cycle === 'yearly' ? 12 : 1)),
    reference: newReference(),
    paymentMethod,
  };
}

export function switchCycle(record: SubscriptionRecord, cycle: BillingCycle): SubscriptionRecord {
  const now = new Date();
  return {
    ...record,
    cycle,
    renewsAt: toISODate(addMonths(now, cycle === 'yearly' ? 12 : 1)),
  };
}

export function invoicesFor(record: SubscriptionRecord): DemoInvoice[] {
  const plan = planById(record.planId);
  const stepMonths = record.cycle === 'yearly' ? 12 : 1;
  const start = parseISODate(record.startedAt);
  const today = new Date();
  const invoices: DemoInvoice[] = [];

  for (let index = 0; index < 6; index += 1) {
    const issued = addMonths(start, index * stepMonths);
    if (issued.getTime() > today.getTime()) break;
    invoices.push({
      id: `INV-${issued.getFullYear()}-${String(1042 + index).padStart(4, '0')}`,
      issuedAt: toISODate(issued),
      planId: record.planId,
      cycle: record.cycle,
      amount: priceFor(plan, record.cycle),
      status: 'Paid',
    });
  }

  return invoices.reverse();
}

export function usageFor(plan: Plan): UsageMetric[] {
  const usage = DEMO_USAGE[plan.id];
  return [
    { label: 'Tills', used: usage.tills, limit: plan.limits.tills, unit: '' },
    { label: 'Staff accounts', used: usage.users, limit: plan.limits.users, unit: '' },
    { label: 'Products', used: usage.products, limit: plan.limits.products, unit: '' },
    { label: 'Database storage', used: usage.storageGb, limit: plan.limits.storageGb, unit: 'GB' },
  ];
}
