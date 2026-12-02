import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge } from '../../../shared/ui/Badge';
import { Button } from '../../../shared/ui/Button';
import { Card } from '../../../shared/ui/Card';
import { ConfirmDialog } from '../../../shared/ui/ConfirmDialog';
import { Table } from '../../../shared/ui/Table';
import { toast } from '../../../shared/ui/toast';
import { formatDate } from '../../../shared/utils/date';
import {
  BillingCycle,
  cycleLabel,
  formatLimit,
  formatUGX,
  planById,
  priceFor,
  yearlySaving,
} from '../lib/plans';
import {
  DemoInvoice,
  SubscriptionRecord,
  invoicesFor,
  parseISODate,
  readSubscription,
  saveSubscription,
  switchCycle,
  usageFor,
} from '../lib/subscription';

export function SubscriptionPage() {
  const [record, setRecord] = useState<SubscriptionRecord>(() => readSubscription());
  const [cancelOpen, setCancelOpen] = useState(false);

  const plan = planById(record.planId);
  const amount = priceFor(plan, record.cycle);
  const invoices = invoicesFor(record);
  const usage = usageFor(plan);
  const isActive = record.status === 'active';

  const apply = (next: SubscriptionRecord, message: string) => {
    saveSubscription(next);
    setRecord(next);
    toast.success(message);
  };

  const handleSwitchCycle = (cycle: BillingCycle) => {
    if (cycle === record.cycle) return;
    apply(switchCycle(record, cycle), `Billing switched to ${cycleLabel(cycle).toLowerCase()}`);
  };

  const handleCancel = () => {
    setCancelOpen(false);
    apply({ ...record, status: 'cancelled' }, 'Subscription cancelled (demo)');
  };

  const handleResume = () => {
    const next = switchCycle({ ...record, status: 'active' }, record.cycle);
    apply({ ...next, status: 'active' }, 'Subscription resumed');
  };

  const handleDownload = (invoice: DemoInvoice) => {
    toast.info(`${invoice.id} is demo data — no file is generated.`);
  };

  const otherCycle: BillingCycle = record.cycle === 'monthly' ? 'yearly' : 'monthly';

  return (
    <div className="page">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold text-surface-700">Subscription</h1>
          <p className="text-sm text-surface-400">Your plan, billing cycle and past invoices.</p>
        </div>
        <Link to="/pricing" className="btn-secondary w-full sm:w-auto">
          Compare plans
        </Link>
      </div>

      <Card>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-semibold text-surface-700">{plan.name}</h2>
              <Badge variant={isActive ? 'success' : 'warning'}>
                {isActive ? 'Active' : 'Cancelled'}
              </Badge>
            </div>
            <p className="mt-1 text-sm text-surface-400">{plan.audience}</p>
            <p className="mt-3 text-2xl font-semibold tracking-tight text-surface-700">
              {formatUGX(amount)}
              <span className="ml-1 text-sm font-normal text-surface-400">
                /{record.cycle === 'yearly' ? 'year' : 'month'}
              </span>
            </p>
            <p className="mt-1 text-xs text-surface-400">
              {isActive ? 'Renews on' : 'Access ends on'} {formatDate(record.renewsAt)} ·{' '}
              {cycleLabel(record.cycle)} billing
            </p>
          </div>

          <div className="flex flex-col gap-2 sm:w-56">
            <Button
              variant="secondary"
              onClick={() => handleSwitchCycle(otherCycle)}
              disabled={!isActive}
            >
              Switch to {otherCycle}
            </Button>
            {isActive ? (
              <Button variant="danger" onClick={() => setCancelOpen(true)}>
                Cancel plan
              </Button>
            ) : (
              <Button onClick={handleResume}>Resume plan</Button>
            )}
          </div>
        </div>

        <dl className="mt-5 grid grid-cols-1 gap-3 border-t border-surface-100 pt-4 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-xs uppercase tracking-wide text-surface-400">Started</dt>
            <dd className="mt-0.5 text-surface-600">
              {parseISODate(record.startedAt).toLocaleDateString('en-UG', {
                year: 'numeric',
                month: 'long',
                day: 'numeric',
              })}
            </dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-surface-400">Payment method</dt>
            <dd className="mt-0.5 text-surface-600">{record.paymentMethod}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-surface-400">Reference</dt>
            <dd className="mt-0.5 font-mono text-xs text-surface-600">{record.reference}</dd>
          </div>
        </dl>
      </Card>

      {isActive && (
        <div className="flex flex-col gap-3 rounded-lg border border-primary-100 bg-primary-50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-medium text-primary-700">
              {otherCycle === 'yearly'
                ? `Switch to yearly and save ${formatUGX(yearlySaving(plan))}`
                : `Go monthly for ${formatUGX(plan.monthlyPrice)} a month`}
            </p>
            <p className="text-xs text-primary-600">
              {otherCycle === 'yearly'
                ? `${formatUGX(priceFor(plan, 'yearly'))} once a year instead of ${formatUGX(
                    plan.monthlyPrice * 12,
                  )}.`
                : 'Yearly billing is charged for ten months, so two months are free.'}
            </p>
          </div>
          <Button onClick={() => handleSwitchCycle(otherCycle)}>
            Switch to {otherCycle}
          </Button>
        </div>
      )}

      <Card title="Plan usage" subtitle="Demo numbers based on the limits of this plan.">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {usage.map((metric) => {
            const ratio = metric.limit ? metric.used / metric.limit : 0;
            const percent = metric.limit ? Math.min(100, Math.round(ratio * 100)) : 0;
            const nearLimit = metric.limit !== null && percent >= 80;
            return (
              <div key={metric.label}>
                <div className="flex items-baseline justify-between gap-2 text-sm">
                  <span className="font-medium text-surface-600">{metric.label}</span>
                  <span className="text-xs text-surface-400">
                    {metric.used.toLocaleString('en-UG')}
                    {metric.unit ? ` ${metric.unit}` : ''} /{' '}
                    {formatLimit(metric.limit, metric.unit)}
                  </span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-surface-100">
                  <div
                    className={`h-full rounded-full ${nearLimit ? 'bg-warning' : 'bg-primary-500'}`}
                    style={{ width: `${metric.limit ? percent : 8}%` }}
                    aria-hidden="true"
                  />
                </div>
              </div>
            );
          })}
        </div>
        <p className="mt-4 text-xs text-surface-400">
          Approaching a limit? Compare plans to move up a tier.
        </p>
      </Card>

      <Card title="Billing history" subtitle="Invoices from the current billing cycle backwards.">
        <Table
          columns={[
            {
              key: 'invoice',
              header: 'Invoice',
              render: (invoice: DemoInvoice) => (
                <span className="font-mono text-xs text-surface-600">{invoice.id}</span>
              ),
            },
            {
              key: 'date',
              header: 'Date',
              render: (invoice: DemoInvoice) => formatDate(invoice.issuedAt),
            },
            {
              key: 'plan',
              header: 'Plan',
              render: (invoice: DemoInvoice) => planById(invoice.planId).name,
            },
            {
              key: 'cycle',
              header: 'Billing',
              render: (invoice: DemoInvoice) => cycleLabel(invoice.cycle),
            },
            {
              key: 'amount',
              header: 'Amount',
              render: (invoice: DemoInvoice) => formatUGX(invoice.amount),
            },
            {
              key: 'status',
              header: 'Status',
              render: (invoice: DemoInvoice) => <Badge variant="success">{invoice.status}</Badge>,
            },
            {
              key: 'actions',
              header: '',
              render: (invoice: DemoInvoice) => (
                <Button variant="ghost" size="sm" onClick={() => handleDownload(invoice)}>
                  Download
                </Button>
              ),
            },
          ]}
          data={invoices}
          keyExtractor={(invoice) => invoice.id}
          emptyMessage="No invoices yet"
        />
      </Card>

      <p className="text-center text-xs text-surface-400">
        Demo data: this subscription is stored in your browser only and is not connected to billing.
      </p>

      <ConfirmDialog
        isOpen={cancelOpen}
        title="Cancel subscription?"
        message={
          <>
            <p>
              {plan.name} will stay available until {formatDate(record.renewsAt)}. After that the
              shop drops to read-only demo mode.
            </p>
            <p className="mt-2 text-xs text-surface-400">Nothing is charged in this demo.</p>
          </>
        }
        confirmLabel="Cancel plan"
        onConfirm={handleCancel}
        onCancel={() => setCancelOpen(false)}
      />
    </div>
  );
}
