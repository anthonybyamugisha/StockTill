import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Card } from '../../../shared/ui/Card';
import { Table } from '../../../shared/ui/Table';
import {
  BillingCycle,
  PLANS,
  YEARLY_DISCOUNT_PERCENT,
  YEARLY_MONTHS_CHARGED,
  YEARLY_MONTHS_FREE,
  formatUGX,
  priceFor,
  yearlySaving,
} from '../lib/plans';

interface ComparisonRow {
  feature: string;
  small: string;
  medium: string;
  supermarket: string;
}

const COMPARISON: ComparisonRow[] = [
  { feature: 'Tills', small: '1', medium: '3', supermarket: 'Unlimited' },
  { feature: 'Staff accounts', small: '2', medium: '8', supermarket: '25' },
  { feature: 'Products', small: '1,000', medium: '5,000', supermarket: 'Unlimited' },
  { feature: 'Managed database', small: '5 GB', medium: '20 GB', supermarket: '100 GB' },
  { feature: 'POS, catalog and stock ledger', small: 'Included', medium: 'Included', supermarket: 'Included' },
  { feature: 'Receipts, barcode and voice entry', small: 'Included', medium: 'Included', supermarket: 'Included' },
  { feature: 'Suppliers and purchase orders', small: '—', medium: 'Included', supermarket: 'Included' },
  { feature: 'Shifts and cash reconciliation', small: '—', medium: 'Included', supermarket: 'Included' },
  { feature: 'Reports and CSV exports', small: 'Daily sales', medium: 'All reports', supermarket: 'All reports' },
  { feature: 'Audit log', small: '—', medium: '—', supermarket: 'Included' },
  { feature: 'Support', small: 'Email', medium: 'Priority email', supermarket: 'Priority + onboarding' },
];

const CYCLES: BillingCycle[] = ['monthly', 'yearly'];

export function PricingPage() {
  const [cycle, setCycle] = useState<BillingCycle>('monthly');

  return (
    <div className="page">
      <section className="rounded-lg bg-white px-4 py-8 shadow-card sm:px-8 sm:py-10">
        <div className="mx-auto max-w-2xl text-center">
          <span className="badge bg-primary-100 text-primary-700">Subscription plans</span>
          <h1 className="mt-3 text-2xl font-semibold text-surface-700 sm:text-3xl">
            Pricing that fits the size of your shop
          </h1>
          <p className="mt-2 text-sm text-surface-500 sm:text-base">
            Every plan includes the POS, stock keeping, receipts and a managed database — priced in
            UGX, billed monthly or yearly.
          </p>

          <div className="mt-6 flex flex-col items-center gap-2">
            <div
              className="inline-flex rounded-full border border-surface-200 bg-surface-50 p-1"
              role="group"
              aria-label="Billing cycle"
            >
              {CYCLES.map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={cycle === option}
                  onClick={() => setCycle(option)}
                  className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
                    cycle === option
                      ? 'bg-primary-500 text-white shadow-sm'
                      : 'text-surface-500 hover:text-surface-700'
                  }`}
                >
                  {option === 'monthly' ? 'Monthly' : 'Yearly'}
                  {option === 'yearly' && (
                    <span
                      className={`ml-2 rounded-full px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                        cycle === 'yearly'
                          ? 'bg-white/20 text-white'
                          : 'bg-green-100 text-green-800'
                      }`}
                    >
                      {YEARLY_MONTHS_FREE} months free
                    </span>
                  )}
                </button>
              ))}
            </div>
            <p className="text-xs text-surface-400">
              {cycle === 'yearly'
                ? `Yearly billing charges ${YEARLY_MONTHS_CHARGED} months and gives you ${YEARLY_MONTHS_FREE} free — about ${YEARLY_DISCOUNT_PERCENT}% off.`
                : 'Pay for a year and get two months free on every plan.'}
            </p>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {PLANS.map((plan) => (
          <article
            key={plan.id}
            className={`relative flex flex-col rounded-lg border bg-white p-5 shadow-card sm:p-6 ${
              plan.popular ? 'border-primary-500 ring-1 ring-primary-500' : 'border-surface-100'
            }`}
          >
            {plan.popular && (
              <span className="badge absolute -top-3 left-5 bg-primary-500 text-white">
                Most popular
              </span>
            )}
            <h2 className="text-lg font-semibold text-surface-700">{plan.name}</h2>
            <p className="text-xs font-medium uppercase tracking-wide text-surface-400">
              {plan.audience}
            </p>
            <p className="mt-3 text-sm text-surface-500">{plan.summary}</p>

            <div className="mt-4 flex items-end gap-1">
              <span className="text-2xl font-semibold tracking-tight text-surface-700 sm:text-3xl">
                {formatUGX(priceFor(plan, cycle))}
              </span>
              <span className="pb-1 text-sm text-surface-400">
                /{cycle === 'yearly' ? 'year' : 'month'}
              </span>
            </div>
            {cycle === 'yearly' ? (
              <p className="mt-1 text-xs font-medium text-success">
                {YEARLY_MONTHS_CHARGED} months billed · you save {formatUGX(yearlySaving(plan))}
              </p>
            ) : (
              <p className="mt-1 text-xs text-surface-400">
                Pay yearly and save {formatUGX(yearlySaving(plan))}
              </p>
            )}

            <ul className="mt-5 flex-1 space-y-2 text-sm text-surface-600">
              {plan.features.map((feature) => (
                <li key={feature} className="flex gap-2">
                  <svg
                    className="mt-0.5 h-4 w-4 shrink-0 text-success"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    aria-hidden="true"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                  <span>{feature}</span>
                </li>
              ))}
            </ul>

            <Link
              to={`/subscription/checkout?plan=${plan.id}&cycle=${cycle}`}
              className={`mt-6 w-full ${plan.popular ? 'btn-primary' : 'btn-secondary'}`}
            >
              Choose {plan.name}
            </Link>
          </article>
        ))}
      </section>

      <Card
        title="Compare plans"
        subtitle="One deployment, one data set — the plan sets your limits."
      >
        <Table
          columns={[
            { key: 'feature', header: 'Feature', render: (row: ComparisonRow) => row.feature },
            { key: 'small', header: 'Small shop', render: (row: ComparisonRow) => row.small },
            { key: 'medium', header: 'Growing shop', render: (row: ComparisonRow) => row.medium },
            { key: 'supermarket', header: 'Supermarket', render: (row: ComparisonRow) => row.supermarket },
          ]}
          data={COMPARISON}
          keyExtractor={(row) => row.feature}
        />
      </Card>

      <p className="text-center text-xs text-surface-400">
        Demonstration only — choosing a plan opens a simulated checkout and no payment is collected.
      </p>
    </div>
  );
}
