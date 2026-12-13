import { useTranslations } from 'next-intl';
import type { ChangelogItemType } from '@/entities/system/changelog.entities';
import { cn } from '@/lib/utils';

const TAG_STYLES: Record<ChangelogItemType, string> = {
  new: 'bg-primary/10 text-primary',
  improved: 'bg-muted text-foreground',
  fixed: 'bg-muted text-muted-foreground',
};

export function ChangelogTypeTag({ type, className }: { type: ChangelogItemType; className?: string }) {
  const t = useTranslations('components.changelog.types');
  return (
    <span
      className={cn(
        'inline-flex w-fit items-center rounded-md px-2 py-0.5 text-xs leading-5 font-medium',
        TAG_STYLES[type],
        className,
      )}
    >
      {t(type)}
    </span>
  );
}
