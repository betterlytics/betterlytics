import { env } from '@/lib/env';

/** A link a tool can hand back to the dashboard, or to one of its pages: dashboardUrl(id, 'funnels'). */
export function dashboardUrl(dashboardId: string, page?: string): string {
  const url = `${env.PUBLIC_BASE_URL}/dashboard/${encodeURIComponent(dashboardId)}`;
  return page ? `${url}/${page.replace(/^\/+/, '')}` : url;
}
