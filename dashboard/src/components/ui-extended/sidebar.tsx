'use client';

import * as React from 'react';
import { SidebarContent as ShadcnSidebarContent } from '@/components/ui/sidebar';
import { ScrollArea } from '@/components/ui/scroll-area';
import { cn } from '@/lib/utils';

/** Like the shadcn SidebarContent, but scrolls with our ScrollArea scrollbar instead of the native one. */
function SidebarContent({ className, children, ...props }: React.ComponentProps<typeof ShadcnSidebarContent>) {
  return (
    <ShadcnSidebarContent className={cn('overflow-hidden', className)} {...props}>
      <ScrollArea
        className={cn(
          'min-h-0 flex-1 [&>[data-slot=scroll-area-viewport]>div]:!block',
          'group-data-[collapsible=icon]:[&>[data-slot=scroll-area-scrollbar]]:hidden group-data-[collapsible=icon]:[&>[data-slot=scroll-area-viewport]]:!overflow-hidden',
        )}
      >
        <div className='flex flex-col gap-2'>{children}</div>
      </ScrollArea>
    </ShadcnSidebarContent>
  );
}

export { SidebarContent };
