import { Suspense } from 'react';
import { getMcpActivityAction } from '@/actions/admin/mcpActivity.action';
import {
  MCP_AUDIT_RETENTION,
  McpActivityFilterSchema,
  type McpActivityFilter,
} from '@/entities/dashboard/mcpAuditLog.entities';
import { AdminPage } from '@/app/(app)/(protected)/admin/_components/AdminPage';
import { AdminPagination } from '@/app/(app)/(protected)/admin/_components/AdminPagination';
import { SearchInput } from '@/app/(app)/(protected)/admin/_components/SearchInput';
import { parsePage } from '@/app/(app)/(protected)/admin/_lib/format';
import { requireAdminPage } from '@/app/(app)/(protected)/admin/_lib/guard';
import { ActivityFilterTabs } from './_components/ActivityFilterTabs';
import { McpActivityTable } from './_components/McpActivityTable';

type McpActivityPageProps = {
  searchParams: Promise<{ search?: string; filter?: string; page?: string }>;
};

const EMPTY_MESSAGES: Record<McpActivityFilter, string> = {
  all: 'No MCP calls yet.',
  reads: 'No reads yet.',
  writes: 'No writes yet.',
  unknown: 'No calls to unknown tools.',
  refusals: 'No refusals.',
};

export default async function AdminMcpActivityPage({ searchParams }: McpActivityPageProps) {
  const params = await searchParams;
  const filter = McpActivityFilterSchema.catch('all').parse(params.filter);
  const search = params.search?.trim() || undefined;

  await requireAdminPage('mcp-activity');
  const result = await getMcpActivityAction({ search, filter, page: parsePage(params.page) });
  if (!result.success) throw new Error(result.error.message);
  const { entries, total, page, pageSize, totalPages } = result.data;

  return (
    <AdminPage
      width='wide'
      title='MCP activity'
      description={`Agents' tool calls. Writes are kept ${MCP_AUDIT_RETENTION.writeMonths} months, the rest ${MCP_AUDIT_RETENTION.readDays} days.`}
    >
      <div className='mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'>
        <ActivityFilterTabs active={filter} search={search} />
        <Suspense>
          <SearchInput placeholder='Search user email' />
        </Suspense>
      </div>

      <McpActivityTable
        entries={entries}
        emptyMessage={search ? 'No calls match your search.' : EMPTY_MESSAGES[filter]}
      />

      <Suspense>
        <AdminPagination page={page} totalPages={totalPages} total={total} pageSize={pageSize} />
      </Suspense>
    </AdminPage>
  );
}
