import Link from 'next/link';
import { cn } from '@/lib/utils';
import type { McpActivityFilter } from '@/entities/dashboard/mcpAuditLog.entities';

const TABS: Array<{ filter: McpActivityFilter; label: string }> = [
  { filter: 'all', label: 'All' },
  { filter: 'reads', label: 'Reads' },
  { filter: 'writes', label: 'Writes' },
  { filter: 'unknown', label: 'Unknown' },
  { filter: 'refusals', label: 'Refusals' },
];

type ActivityFilterTabsProps = {
  active: McpActivityFilter;
  search?: string;
};

export function ActivityFilterTabs({ active, search }: ActivityFilterTabsProps) {
  const hrefFor = (filter: McpActivityFilter) => {
    const params = new URLSearchParams();
    if (filter !== 'all') params.set('filter', filter);
    if (search) params.set('search', search);
    const query = params.toString();
    return query ? `/admin/mcp-activity?${query}` : '/admin/mcp-activity';
  };

  return (
    <nav
      aria-label='Filter MCP activity'
      className='bg-muted/50 flex w-full overflow-x-auto rounded-md border p-0.5 sm:inline-flex sm:w-auto'
    >
      {TABS.map(({ filter, label }) => {
        const isActive = filter === active;
        return (
          <Link
            key={filter}
            href={hrefFor(filter)}
            aria-current={isActive ? 'page' : undefined}
            className={cn(
              'grow rounded px-1.5 py-1 text-center text-sm font-medium transition-colors sm:grow-0 sm:px-3',
              isActive ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
