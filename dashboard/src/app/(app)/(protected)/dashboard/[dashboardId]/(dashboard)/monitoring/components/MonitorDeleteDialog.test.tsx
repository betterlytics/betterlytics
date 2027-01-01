import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { PublicEnvironmentVariablesProvider } from '@/contexts/PublicEnvironmentVariablesContextProvider';
import type { getPublicEnvironmentVariables } from '@/services/system/environment.service';
import { MonitorDeleteDialog } from '@/app/(app)/(protected)/dashboard/[dashboardId]/(dashboard)/monitoring/components/MonitorDeleteDialog';

const deletionImpactOptions = vi.hoisted(() => vi.fn());
const settledDeletionImpact = vi.hoisted(() => vi.fn());

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));
vi.mock('@/trpc/client', async () => {
  const { useQuery } = await import('@tanstack/react-query');
  return {
    trpc: {
      monitors: {
        deletionImpact: {
          useQuery: (input: object, options: object) => {
            deletionImpactOptions(options);
            const live = useQuery({
              queryKey: ['monitors.deletionImpact', input],
              queryFn: async () => [],
              ...options,
            });
            return settledDeletionImpact() ?? live;
          },
        },
      },
    },
  };
});
vi.mock('@/components/ui/alert-dialog', () => {
  const Passthrough = ({ children }: { children?: ReactNode }) => <div>{children}</div>;
  return {
    AlertDialog: Passthrough,
    AlertDialogContent: Passthrough,
    AlertDialogHeader: Passthrough,
    AlertDialogTitle: Passthrough,
    AlertDialogDescription: Passthrough,
    AlertDialogFooter: Passthrough,
    AlertDialogCancel: ({ children, disabled }: { children?: ReactNode; disabled?: boolean }) => (
      <button disabled={disabled}>{children}</button>
    ),
  };
});

const PAGES = [{ id: 'page-1', name: 'Acme Status', willBeEmpty: true }];

function renderDialog({
  statusPagesEnabled,
  isPending = false,
}: {
  statusPagesEnabled: boolean;
  isPending?: boolean;
}) {
  const publicEnvironmentVariables = {
    ENABLE_UPTIME_MONITORING: true,
    ENABLE_PUBLIC_STATUS_PAGES: statusPagesEnabled,
  } as ReturnType<typeof getPublicEnvironmentVariables>;

  return renderToStaticMarkup(
    <QueryClientProvider client={new QueryClient()}>
      <PublicEnvironmentVariablesProvider publicEnvironmentVariables={publicEnvironmentVariables}>
        <MonitorDeleteDialog
          dashboardId='dashboard-1'
          monitorId='monitor-1'
          onOpenChange={vi.fn()}
          onConfirm={vi.fn()}
          isPending={isPending}
        />
      </PublicEnvironmentVariablesProvider>
    </QueryClientProvider>,
  );
}

function countDisabledButtons(html: string) {
  return html.match(/<button[^>]* disabled=""/g)?.length ?? 0;
}

beforeEach(() => {
  vi.resetAllMocks();
});

describe('MonitorDeleteDialog', () => {
  it('holds the delete until the status page check returns when public status pages are enabled', () => {
    const html = renderDialog({ statusPagesEnabled: true });

    expect(deletionImpactOptions).toHaveBeenCalledWith(expect.objectContaining({ enabled: true }));
    expect(html).toContain('deleteImpactLoading');
    expect(countDisabledButtons(html)).toBe(1);
  });

  it('skips the status page check and allows the delete right away when public status pages are disabled', () => {
    const html = renderDialog({ statusPagesEnabled: false });

    expect(deletionImpactOptions).toHaveBeenCalledWith(expect.objectContaining({ enabled: false }));
    expect(html).not.toContain('deleteImpactLoading');
    expect(countDisabledButtons(html)).toBe(0);
  });

  it('lists the affected status pages and allows the delete once the check succeeds', () => {
    settledDeletionImpact.mockReturnValue({ isPending: false, isFetching: false, isError: false, data: PAGES });

    const html = renderDialog({ statusPagesEnabled: true });

    expect(html).toContain('Acme Status');
    expect(html).toContain('deleteImpactEmptyWarning');
    expect(countDisabledButtons(html)).toBe(0);
  });

  it('warns, offers a retry and still allows the delete when the check fails', () => {
    settledDeletionImpact.mockReturnValue({
      isPending: false,
      isFetching: false,
      isError: true,
      refetch: vi.fn(),
    });

    const html = renderDialog({ statusPagesEnabled: true });

    expect(html).toContain('deleteImpactError');
    expect(html).toContain('deleteImpactRetry');
    expect(countDisabledButtons(html)).toBe(0);
  });

  it('holds both cancel and delete while the monitor is being deleted', () => {
    const html = renderDialog({ statusPagesEnabled: false, isPending: true });

    expect(html).toContain('deleting');
    expect(countDisabledButtons(html)).toBe(2);
  });
});
