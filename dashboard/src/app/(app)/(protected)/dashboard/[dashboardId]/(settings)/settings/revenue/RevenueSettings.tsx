'use client';

import { useEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import {
  choosePaymentProductsAction,
  disconnectPaymentProviderAction,
} from '@/app/actions/dashboard/revenue.action';
import { UpgradeButton } from '@/components/billing/UpgradeButton';
import { DestructiveActionDialog } from '@/components/dialogs';
import SettingsSection from '@/components/settings/SettingsSection';
import { useUpgrade } from '@/contexts/CapabilitiesProvider';
import { importStateOf } from '@/entities/payments/paymentConnection.entities';
import type { PaymentConnectionView, RevenueSettingsView } from '@/entities/payments/paymentSettings.entities';
import type { PaymentProviderId } from '@/entities/payments/payments.entities';
import { useDashboardId } from '@/hooks/use-dashboard-id';
import { CheckoutCode } from './CheckoutCode';
import { AvailableProvider, ConnectionCard } from './ConnectionCard';
import { KeyDialog } from './KeyDialog';
import { ProductsDialog } from './ProductsDialog';
import { RevenueOptions } from './RevenueOptions';

/** While payments are being imported, the page follows along. */
const IMPORT_REFRESH_MS = 5000;

type OpenDialog =
  | { type: 'connect'; provider: PaymentProviderId }
  | { type: 'replaceKey'; connection: PaymentConnectionView }
  | { type: 'products'; connection: PaymentConnectionView }
  | { type: 'disconnect'; connection: PaymentConnectionView };

export default function RevenueSettings({ view }: { view: RevenueSettingsView }) {
  const { providers, connections, matching, products } = view;
  const t = useTranslations('revenue.settings');
  const router = useRouter();
  const dashboardId = useDashboardId();
  const { plan } = useUpgrade((caps) => caps.revenue.revenueEnabled);
  const [isPending, startTransition] = useTransition();
  const [dialog, setDialog] = useState<OpenDialog | null>(null);

  const nameOf = (id: PaymentProviderId) => providers.find((provider) => provider.id === id)?.name ?? id;
  const open = <T extends OpenDialog['type']>(type: T) =>
    dialog?.type === type ? (dialog as Extract<OpenDialog, { type: T }>) : null;
  const close = () => setDialog(null);

  const isAnyImporting =
    view.isInPlan && connections.some((connection) => importStateOf(connection) === 'importing');
  useEffect(() => {
    if (!isAnyImporting) return;
    const timer = setInterval(() => router.refresh(), IMPORT_REFRESH_MS);
    return () => clearInterval(timer);
  }, [isAnyImporting, router]);

  const run = (action: () => Promise<void>, success: string) =>
    startTransition(async () => {
      try {
        await action();
        close();
        toast.success(success);
        router.refresh();
      } catch {
        toast.error(t('toast.error'));
      }
    });

  // A test connection can be tried out next to a live one, so it doesn't take the place of it
  const available = providers.filter(
    ({ id }) => !connections.some(({ provider, mode }) => provider === id && mode === 'live'),
  );
  const keyProvider = providers.find(
    ({ id }) => id === (open('connect')?.provider ?? open('replaceKey')?.connection.provider),
  );
  const disconnecting = open('disconnect')?.connection;
  const choosing = open('products')?.connection;

  return (
    <div className='space-y-10'>
      <SettingsSection
        title={t('connections.title')}
        description={t('connections.description')}
        upgradePlan={view.isInPlan ? null : plan}
      >
        <div className='divide-border divide-y'>
          {connections.map((connection) => (
            <ConnectionCard
              key={connection.id}
              connection={connection}
              name={nameOf(connection.provider)}
              isPaused={!view.isInPlan}
              matching={matching.find((row) => row.connection_id === connection.id)}
              onReplaceKey={() => setDialog({ type: 'replaceKey', connection })}
              onChooseProducts={() => setDialog({ type: 'products', connection })}
              onDisconnect={() => setDialog({ type: 'disconnect', connection })}
            />
          ))}
          {view.isInPlan &&
            available.map(({ id, name }) => (
              <AvailableProvider
                key={id}
                name={name}
                isTesting={connections.some(({ provider }) => provider === id)}
                onConnect={() => setDialog({ type: 'connect', provider: id })}
              />
            ))}
          {!view.isInPlan && plan && (
            <div className='flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0'>
              <p className='text-muted-foreground text-sm'>{t('locked', { plan: plan.name })}</p>
              <UpgradeButton>{t('upgrade', { plan: plan.name })}</UpgradeButton>
            </div>
          )}
        </div>
      </SettingsSection>

      {view.isInPlan && (
        <SettingsSection title={t('code.title')} description={t('code.description')}>
          <CheckoutCode providers={providers} initialProvider={connections[0]?.provider} />
        </SettingsSection>
      )}

      {connections.length > 0 && (
        <SettingsSection title={t('options.title')}>
          <RevenueOptions view={view} />
        </SettingsSection>
      )}

      {keyProvider && (
        <KeyDialog provider={keyProvider} connection={open('replaceKey')?.connection} onClose={close} />
      )}
      {choosing && (
        <ProductsDialog
          key={choosing.id}
          name={nameOf(choosing.provider)}
          chosen={choosing.productIds}
          products={products.filter((product) => product.connection_id === choosing.id)}
          isPending={isPending}
          onClose={close}
          onSave={(productIds) =>
            run(() => choosePaymentProductsAction(dashboardId, choosing.id, productIds), t('toast.productsSaved'))
          }
        />
      )}
      {disconnecting && (
        <DestructiveActionDialog
          open
          onOpenChange={(isOpen) => !isOpen && !isPending && close()}
          title={t('disconnectDialog.title', { name: nameOf(disconnecting.provider) })}
          description={t('disconnectDialog.description', { name: nameOf(disconnecting.provider) })}
          confirmLabel={t('disconnectDialog.confirm')}
          pendingLabel={t('disconnectDialog.pending')}
          isPending={isPending}
          onConfirm={() =>
            run(
              () => disconnectPaymentProviderAction(dashboardId, disconnecting.id),
              t('toast.disconnected', { name: nameOf(disconnecting.provider) }),
            )
          }
        />
      )}
    </div>
  );
}
