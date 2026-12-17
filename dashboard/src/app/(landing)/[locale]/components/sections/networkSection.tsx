import { ArrowUpRight, Minus, Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { EuSeal } from '@/landing/components/illustrations/euSeal';
import { CountUp } from '@/landing/components/ui/countUp';
import { Panel, Section } from '@/landing/components/ui/frame';
import { Reveal } from '@/landing/components/ui/reveal';
import { Label } from '@/landing/components/ui/text';
import { SHOW_QUOTE } from '@/landing/content/testimonials';
import { cn } from '@/landing/lib/cn';
import { IDS } from '@/landing/lib/ids';
import { LINKS } from '@/landing/lib/links';
import { FrameworkStrip } from './frameworkStrip';
import styles from './networkSection.module.css';
import { SnippetPanel } from './snippetPanel';

/* size: static/analytics.js as served, gzipped; bots: per-site median of pageviews filtered as bots in prod (21.6%, 30 days to 2026-10-04) */
const BOT_PERCENT = 20;
const STATS = [
  { key: 'size', value: 3.5, decimals: 1, unit: 'kB' },
  { key: 'bots', value: BOT_PERCENT, decimals: 0, unit: '%' },
  { key: 'openSource', value: 100, decimals: 0, unit: '%' },
  { key: 'cookies', value: 0, decimals: 0, unit: '' },
] as const;

type Stat = (typeof STATS)[number];

function StatDetail({ name }: { name: Stat['key'] }) {
  const t = useTranslations('landing.network.stats');
  switch (name) {
    case 'size':
      return (
        <div className={styles.waterfall} role='img' aria-label={t('size.timing')}>
          <span className='text-on-volt/80'>index.html</span>
          <span>analytics.js</span>
          <div className={styles.timeline}>
            <span className={styles.htmlBar} />
            <span className={styles.scriptBar} />
          </div>
        </div>
      );
    case 'bots': {
      const total = 1000;
      const filtered = (total * BOT_PERCENT) / 100;
      return (
        <div className={styles.bots}>
          <p className='text-on-volt/80'>{t('bots.example', { total })}</p>
          <div className={styles.meter} aria-hidden>
            <span className={styles.filtered} style={{ width: `${BOT_PERCENT}%` }} />
          </div>
          <div className={styles.legend}>
            <span>{t('bots.counted', { count: total - filtered })}</span>
            <span>{t('bots.filtered', { count: filtered })}</span>
          </div>
        </div>
      );
    }
    case 'openSource':
      return (
        <a
          className='relative z-2 mt-1 mb-1.5 inline-flex items-center gap-1 py-2 font-medium underline decoration-current/55 underline-offset-4 hover:decoration-current focus-visible:outline-current'
          href={LINKS.github}
          target='_blank'
          rel='noopener'
        >
          {t('openSource.link')}
          <ArrowUpRight className='size-4 shrink-0' aria-hidden />
        </a>
      );
    case 'cookies':
      return <p className={styles.copy}>{t('cookies.detail')}</p>;
  }
}

function StatRow({ stat, index }: { stat: Stat; index: number }) {
  const t = useTranslations('landing.network.stats');
  const cookies = stat.key === 'cookies';
  return (
    <Reveal index={index} className='flex flex-auto'>
      <details name='network-stats' open={cookies} className={cn(styles.row, 'group')}>
        <summary className={styles.summary}>
          {cookies && <EuSeal />}
          <span className='flex items-baseline gap-1'>
            {cookies ? (
              <b className={styles.figure}>0</b>
            ) : (
              <CountUp className={styles.figure} value={stat.value} decimals={stat.decimals} />
            )}
            {stat.unit && <span className={styles.unit}>{stat.unit}</span>}
          </span>
          <span className='relative pt-1'>
            <Label className='flex items-center justify-between gap-2 font-medium text-inherit'>
              {t(`${stat.key}.label`)}
              <Plus className='size-4 shrink-0 text-muted group-open:hidden group-hover:text-fg' aria-hidden />
              <Minus className='hidden size-4 shrink-0 group-open:block' aria-hidden />
            </Label>
            <span className={cn(styles.copy, 'mt-1 block')}>{t(`${stat.key}.body`)}</span>
          </span>
        </summary>
        <div className={styles.detail}>
          <StatDetail name={stat.key} />
        </div>
      </details>
    </Reveal>
  );
}

export function NetworkSection() {
  const t = useTranslations('landing.network');
  return (
    // the quote panel (testimonialsSection), when shown, hangs off this panel's bottom rule
    <Section id={IDS.network} title={t('title')} lede={t('lede')} className={cn(SHOW_QUOTE && 'pb-0 max-lg:pb-0')}>
      <Panel flush>
        {/* min-w-0 lets the snippet column narrow past its tab bar (which scrolls) */}
        <div className='grid grid-cols-[1.55fr_1fr] max-xl:grid-cols-1 max-sm:-mx-(--pad)'>
          <div className='flex min-w-0 border-r border-rule-08 bg-hatch p-4.5 transition-ink max-xl:border-r-0 max-xl:border-b max-sm:px-1'>
            <SnippetPanel />
          </div>
          <div className={styles.stats}>
            {STATS.map((stat, index) => (
              <StatRow key={stat.key} stat={stat} index={index} />
            ))}
          </div>
          <FrameworkStrip className='col-span-full' />
        </div>
      </Panel>
    </Section>
  );
}
