'use client';
import { type ComponentProps, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui-extended/tooltip';
import { DisabledTooltip } from '@/components/tooltip/DisabledTooltip';
import { cn } from '@/lib/utils';

type FilterBandButtonProps = Omit<ComponentProps<typeof Button>, 'children'> & {
  icon: ReactNode;
  tooltip?: string;
};

export function FilterBandButton({ icon, tooltip, className, ...props }: FilterBandButtonProps) {
  const button = (
    <Button
      variant='ghost'
      title={tooltip && ''}
      aria-label={tooltip}
      className={cn(
        'text-primary-foreground hover:bg-primary-foreground/15 hover:text-primary-foreground dark:hover:bg-primary-foreground/15 size-8.5 shrink-0 cursor-pointer [--ring:var(--primary-foreground)] [&_svg]:size-4',
        className,
      )}
      {...props}
    >
      {icon}
    </Button>
  );

  if (!tooltip) return button;

  if (props.disabled) {
    return (
      <DisabledTooltip
        disabled
        message={tooltip}
        wrapperClassName='flex shrink-0 cursor-not-allowed'
        contentClassName='border-border bg-popover/95 text-popover-foreground rounded-lg border p-2.5 shadow-xl backdrop-blur-sm'
      >
        {() => button}
      </DisabledTooltip>
    );
  }

  return (
    <Tooltip>
      <TooltipTrigger asChild>{button}</TooltipTrigger>
      <TooltipContent>{tooltip}</TooltipContent>
    </Tooltip>
  );
}
