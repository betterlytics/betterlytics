import { cn } from '@/lib/utils';

/** One row as soon as every tile fits next to the others, which takes a wider screen with more than six. */
export const metricsGrid = (tiles: number) =>
  cn(
    'grid grid-cols-2 gap-1',
    tiles > 6
      ? 'lg:grid-cols-4 min-[1440px]:grid-flow-col min-[1440px]:grid-cols-none'
      : 'lg:grid-cols-3 xl:grid-flow-col xl:grid-cols-none',
  );
