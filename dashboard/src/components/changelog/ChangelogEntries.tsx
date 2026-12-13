import Image from 'next/image';
import type { ReactNode } from 'react';
import type { SupportedLanguages } from '@/constants/i18n';
import type {
  ChangelogContentBlock,
  ChangelogItem,
  ChangelogRoundup,
} from '@/entities/system/changelog.entities';
import { cn } from '@/lib/utils';
import { ChangelogTypeTag } from './ChangelogTypeTag';

function formatDay(date: string, locale: SupportedLanguages) {
  return new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(date));
}

function formatMonth(monthKey: string, locale: SupportedLanguages) {
  const label = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(`${monthKey}-01T00:00:00.000Z`),
  );
  return label.charAt(0).toLocaleUpperCase(locale) + label.slice(1);
}

function EntryDate({ date, locale }: { date: string; locale: SupportedLanguages }) {
  return (
    <time dateTime={date.slice(0, 10)} className='text-muted-foreground text-sm tabular-nums'>
      {formatDay(date, locale)}
    </time>
  );
}

const ENTRY_GRID = 'grid gap-x-10 gap-y-3 py-8 md:grid-cols-[7rem_minmax(0,1fr)]';

export function ChangelogMonth({
  monthKey,
  locale,
  children,
}: {
  monthKey: string;
  locale: SupportedLanguages;
  children: ReactNode;
}) {
  return (
    <section data-month aria-labelledby={`changelog-${monthKey}`}>
      <h2
        id={`changelog-${monthKey}`}
        className='text-foreground border-border/60 border-b pb-3 text-base font-semibold tracking-tight'
      >
        {formatMonth(monthKey, locale)}
      </h2>
      <div className='divide-border/60 divide-y'>{children}</div>
    </section>
  );
}

export function ChangelogItemEntry({ item, locale }: { item: ChangelogItem; locale: SupportedLanguages }) {
  const isFeature = item.type === 'new';
  return (
    <article data-entry data-types={item.type} className={ENTRY_GRID}>
      <div className='flex items-center gap-3 md:flex-col md:items-start md:gap-2'>
        <EntryDate date={item.date} locale={locale} />
        <ChangelogTypeTag type={item.type} />
      </div>
      <div className='min-w-0 space-y-2'>
        <h3
          className={cn(
            'text-foreground font-semibold tracking-tight',
            isFeature ? 'text-xl md:text-2xl' : 'text-base md:text-lg',
          )}
        >
          {item.title}
        </h3>
        <p className='text-muted-foreground leading-relaxed'>{item.body}</p>
        {item.details?.map((paragraph) => (
          <p key={paragraph} className='text-muted-foreground leading-relaxed'>
            {paragraph}
          </p>
        ))}
        {item.image && (
          <Image
            src={item.image.src}
            alt={item.image.alt}
            width={item.image.width}
            height={item.image.height}
            sizes='(min-width: 768px) 720px, 100vw'
            className='border-border/60 mt-4 w-full rounded-xl border'
          />
        )}
      </div>
    </article>
  );
}

function ChangelogBlock({ block }: { block: ChangelogContentBlock }) {
  switch (block.type) {
    case 'text':
      return (Array.isArray(block.body) ? block.body : [block.body]).map((paragraph) => (
        <p key={paragraph}>{paragraph}</p>
      ));
    case 'list':
      return (
        <ul className='marker:text-muted-foreground/60 list-disc space-y-1.5 pl-5'>
          {block.items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      );
    case 'image':
      return (
        <figure className='space-y-2'>
          <Image
            src={block.src}
            alt={block.alt}
            width={block.width}
            height={block.height}
            className='w-full rounded-xl object-cover'
          />
          {block.caption && <figcaption className='text-xs'>{block.caption}</figcaption>}
        </figure>
      );
  }
}

export function ChangelogRoundupEntry({ roundup, locale }: { roundup: ChangelogRoundup; locale: SupportedLanguages }) {
  const types = [...new Set(roundup.sections.map((section) => section.type))].join(' ');
  return (
    <article data-entry data-types={types} className={ENTRY_GRID}>
      <div>
        <EntryDate date={roundup.date} locale={locale} />
      </div>
      <div className='min-w-0 space-y-5'>
        <header className='space-y-2'>
          <h3 className='text-foreground text-xl font-semibold tracking-tight md:text-2xl'>{roundup.title}</h3>
          <p data-summary className='text-muted-foreground leading-relaxed'>
            {roundup.summary}
          </p>
        </header>
        {roundup.sections.map((section) => (
          <section key={section.id} data-section data-type={section.type} className='space-y-2'>
            <h4 className='text-foreground text-sm font-semibold'>{section.title}</h4>
            <div className='text-muted-foreground space-y-2 text-[0.95rem] leading-relaxed'>
              {section.blocks.map((block, index) => (
                <ChangelogBlock key={index} block={block} />
              ))}
            </div>
          </section>
        ))}
      </div>
    </article>
  );
}
