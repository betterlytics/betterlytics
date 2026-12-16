'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Sparkles } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { authClient } from '@/lib/auth-client';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { cn } from '@/lib/utils';
import { markChangelogSeenAction } from '@/app/actions/system/changelog.action';
import type { WhatsNewEntry } from '@/entities/system/changelog.entities';
import { selectWhatsNew, toSeenDate, type WhatsNewSelection } from '@/utils/changelog';
import { ChangelogTypeTag } from './ChangelogTypeTag';

type ShownSelection = WhatsNewSelection & { sinceLastVisit: boolean };

function latestOf(a: Date | null, b: Date | null) {
  return a && b ? (a > b ? a : b) : (a ?? b);
}

export function ChangelogModal({ entries }: { entries: WhatsNewEntry[] }) {
  const t = useTranslations('components.changelog');
  const locale = useLocale();
  const { data: session } = authClient.useSession();
  const [markedSeenAt, setMarkedSeenAt] = useState<Date | null>(null);
  // Kept as opened, so marking the entries seen doesn't swap the list under the reader
  const [shown, setShown] = useState<ShownSelection | null>(null);

  const seenAt = latestOf(toSeenDate(session?.user?.changelogSeenAt), markedSeenAt);
  const selection = selectWhatsNew(entries, seenAt);
  const newestDate = entries[0]?.date;

  if (!newestDate) {
    return null;
  }

  const openModal = () => {
    setShown({ ...selection, sinceLastVisit: seenAt !== null });
    if (!selection.unseen) {
      return;
    }
    markChangelogSeenAction(newestDate)
      .then((result) => {
        if (result.success) {
          setMarkedSeenAt(new Date(newestDate));
        } else {
          console.error('Failed to mark the changelog seen', result.error);
        }
      })
      .catch((error) => console.error('Failed to mark the changelog seen', error));
  };

  const formatDate = (date: string) =>
    new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(date));

  return (
    <>
      <TooltipProvider delayDuration={200}>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              type='button'
              variant='ghost'
              size='icon'
              className={cn(
                'text-foreground hover:bg-muted/60 relative h-10 w-10 cursor-pointer rounded-full transition-colors',
                selection.unseen && 'bg-primary/10 hover:bg-primary/20',
              )}
              aria-label={t('openButtonAria')}
              onClick={openModal}
              disabled={shown !== null}
            >
              <Sparkles className='text-foreground h-4 w-4' />
              {selection.unseen && (
                <span className='bg-primary pointer-events-none absolute -top-1.5 right-0 flex translate-x-1/2 items-center rounded-full px-1.5 py-0.5 text-[0.55rem] font-semibold tracking-[0.25em] text-white uppercase shadow-lg'>
                  {t('badgeNew')}
                </span>
              )}
            </Button>
          </TooltipTrigger>
          <TooltipContent>{t('tooltipWhatsNew')}</TooltipContent>
        </Tooltip>
      </TooltipProvider>

      <Dialog open={shown !== null} onOpenChange={(open) => !open && setShown(null)}>
        <DialogContent className='max-h-[86vh] w-[min(720px,calc(100vw-1.25rem))] overflow-hidden rounded-2xl border-none p-0 shadow-xl sm:max-h-[90vh] sm:w-[min(680px,calc(100vw-2rem))] sm:rounded-3xl'>
          <div className='border-border/90 bg-background grid max-h-[86vh] grid-rows-[auto,minmax(0,1fr),auto] overflow-hidden rounded-2xl border shadow-lg ring-1 ring-black/5 sm:max-h-[90vh] sm:rounded-3xl sm:shadow-2xl dark:ring-white/5'>
            <div className='from-primary/90 via-primary to-primary/80 relative border-b bg-gradient-to-br px-4 py-3 sm:px-6 sm:py-4'>
              <div className='absolute inset-y-0 right-0 hidden w-1/2 opacity-40 md:block'>
                <div className='absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(255,255,255,0.35),_transparent_60%)]' />
              </div>
              <DialogHeader className='relative space-y-1 text-left'>
                <DialogTitle className='text-primary-foreground/90 flex items-center gap-2 text-xs font-semibold tracking-[0.32em] uppercase sm:text-sm'>
                  <Sparkles className='text-primary-foreground size-3.5' />
                  {t('title')}
                </DialogTitle>
                <DialogDescription className='text-primary-foreground/80 text-xs'>
                  {shown?.unseen && shown.sinceLastVisit ? t('sinceLastVisit') : t('latest')}
                </DialogDescription>
              </DialogHeader>
            </div>

            <div className='relative min-h-0'>
              <ScrollArea className='h-full'>
                <ol className='divide-border/60 divide-y px-4 py-2 sm:px-5 md:px-6'>
                  {shown?.entries.map((entry) => (
                    <li key={entry.id} className='space-y-1.5 py-4'>
                      <div className='flex items-center gap-2'>
                        <time dateTime={entry.date.slice(0, 10)} className='text-muted-foreground text-xs'>
                          {formatDate(entry.date)}
                        </time>
                        {entry.type && <ChangelogTypeTag type={entry.type} />}
                      </div>
                      <p className='text-foreground text-sm font-semibold sm:text-base'>{entry.title}</p>
                      <p className='text-muted-foreground text-[0.8rem] leading-5 sm:text-sm sm:leading-6'>
                        {entry.text}
                      </p>
                      {entry.image && (
                        <Image
                          src={entry.image.src}
                          alt={entry.image.alt}
                          width={entry.image.width}
                          height={entry.image.height}
                          sizes='(min-width: 640px) 620px, 100vw'
                          className='border-border/60 mt-3 w-full rounded-lg border'
                        />
                      )}
                    </li>
                  ))}
                </ol>
              </ScrollArea>
              <div className='from-background pointer-events-none absolute right-2.5 bottom-0 left-0 h-6 bg-gradient-to-t to-transparent sm:h-8' />
            </div>

            <DialogFooter className='border-border/60 bg-muted/30 text-muted-foreground flex shrink-0 flex-col gap-3 rounded-b-[24px] border-t px-4 py-4 text-left text-[0.7rem] sm:flex-row sm:items-center sm:justify-between sm:px-5 sm:py-5 md:px-6'>
              <p className='text-muted-foreground/80 max-w-sm text-[0.7rem] leading-snug sm:max-w-md'>
                {t('haveFeedback')}
              </p>
              <div className='flex flex-col gap-2 sm:flex-row'>
                <Button variant='ghost' asChild className='w-full cursor-pointer text-sm sm:w-auto'>
                  <Link href='/changelog'>{t('viewAll')}</Link>
                </Button>
                <Button className='w-full cursor-pointer text-sm sm:w-auto' onClick={() => setShown(null)}>
                  {t('gotIt')}
                </Button>
              </div>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
