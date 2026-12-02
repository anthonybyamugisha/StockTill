export type BillingCycle = 'monthly' | 'yearly';
export type PlanId = 'small' | 'medium' | 'supermarket';

export interface PlanLimits {
  tills: number | null;
  users: number | null;
  products: number | null;
  storageGb: number;
}

export interface Plan {
  id: PlanId;
  name: string;
  audience: string;
  monthlyPrice: number;
  summary: string;
  limits: PlanLimits;
  features: string[];
  popular: boolean;
}

/** A yearly subscription is charged for ten months, so two months are free. */
export const YEARLY_MONTHS_CHARGED = 10;
export const YEARLY_MONTHS_FREE = 12 - YEARLY_MONTHS_CHARGED;
export const YEARLY_DISCOUNT_PERCENT = Math.round((YEARLY_MONTHS_FREE / 12) * 100);

const SMALL_PLAN: Plan = {
  id: 'small',
  name: 'Small shop',
  audience: 'Kiosk or single counter',
  monthlyPrice: 10_000,
  summary: 'Everything one counter needs to sell all day and keep stock straight.',
  limits: { tills: 1, users: 2, products: 1_000, storageGb: 5 },
  features: [
    'Fast POS with barcode scanning',
    'Products, categories and stock ledger',
    'Receipt printing and reprints',
    'Daily sales and low-stock alerts',
    '5 GB managed database',
  ],
  popular: false,
};

const MEDIUM_PLAN: Plan = {
  id: 'medium',
  name: 'Growing shop',
  audience: 'Two to three tills',
  monthlyPrice: 15_000,
  summary: 'For a shop that buys stock, runs shifts and wants the full picture.',
  limits: { tills: 3, users: 8, products: 5_000, storageGb: 20 },
  features: [
    'Everything in Small shop',
    'Suppliers, purchase orders and invoices',
    'Shifts and cash-drawer reconciliation',
    'Profit, best-seller and cashier reports',
    '20 GB managed database',
  ],
  popular: true,
};

const SUPERMARKET_PLAN: Plan = {
  id: 'supermarket',
  name: 'Supermarket',
  audience: 'Multi-till, high volume',
  monthlyPrice: 20_000,
  summary: 'For a busy floor where every till and every shilling is accounted for.',
  limits: { tills: null, users: 25, products: null, storageGb: 100 },
  features: [
    'Everything in Growing shop',
    'Unlimited tills and products',
    'Up to 25 staff accounts',
    'Audit log for every money action',
    'All CSV exports and payment-mix reports',
    '100 GB managed database and priority support',
  ],
  popular: false,
};

export const PLANS: Plan[] = [SMALL_PLAN, MEDIUM_PLAN, SUPERMARKET_PLAN];

export const DEFAULT_PLAN: Plan = MEDIUM_PLAN;

export function planById(id: string | null | undefined): Plan {
  return PLANS.find((plan) => plan.id === id) ?? DEFAULT_PLAN;
}

export function priceFor(plan: Plan, cycle: BillingCycle): number {
  return cycle === 'yearly' ? plan.monthlyPrice * YEARLY_MONTHS_CHARGED : plan.monthlyPrice;
}

export function monthlyEquivalent(plan: Plan, cycle: BillingCycle): number {
  return Math.round(priceFor(plan, cycle) / 12);
}

export function yearlySaving(plan: Plan): number {
  return plan.monthlyPrice * YEARLY_MONTHS_FREE;
}

export function cycleLabel(cycle: BillingCycle): string {
  return cycle === 'yearly' ? 'Yearly' : 'Monthly';
}

export function cycleNoun(cycle: BillingCycle): string {
  return cycle === 'yearly' ? 'year' : 'month';
}

export function formatUGX(amount: number): string {
  return `UGX ${amount.toLocaleString('en-UG')}`;
}

export function formatLimit(value: number | null, unit: string): string {
  return value === null ? 'Unlimited' : `${value.toLocaleString('en-UG')} ${unit}`;
}
