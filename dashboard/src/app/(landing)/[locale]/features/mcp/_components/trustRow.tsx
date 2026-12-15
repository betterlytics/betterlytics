import { useTranslations } from 'next-intl';
import ruled from '@/landing/components/ui/ruledGrid.module.css';
import { cn } from '@/landing/lib/cn';

const ITEMS = ['read', 'scope', 'revoke'] as const;

/** English until the translation pass: the translated copy still says every tool only reads. */
const UNTRANSLATED: Partial<Record<(typeof ITEMS)[number], { title: string; body: string }>> = {
  read: {
    title: 'Read-only by default',
    body: "Your agent only reads until you allow more, like saving a funnel. It still can't change settings, delete data or post incidents.",
  },
};

export function TrustRow() {
  const t = useTranslations('landing.mcpServer.setup.trust');
  return (
    <ul className={cn(ruled.grid, ruled.cols3, 'border-t border-rule-10 max-sm:mx-0')}>
      {ITEMS.map((key) => {
        const copy = UNTRANSLATED[key] ?? { title: t(`${key}.title`), body: t(`${key}.body`) };
        return (
          <li key={key} className='px-6 pt-5.5 pb-6 transition-ink max-sm:px-4'>
            <p className='text-label leading-5 font-medium tracking-ui'>{copy.title}</p>
            <p className='mt-1.5 max-w-[34ch] text-label leading-[21px] text-pretty text-muted'>{copy.body}</p>
          </li>
        );
      })}
    </ul>
  );
}
