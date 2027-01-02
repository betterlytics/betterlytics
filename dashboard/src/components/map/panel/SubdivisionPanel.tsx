'use client';

import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { FlagIcon, type FlagIconProps } from '@/components/icons';
import SubdivisionMapSection from '@/components/map/panel/SubdivisionMapSection';
import { MAP_CARD_CLASS } from '@/components/map/MapCard';
import { cn } from '@/lib/utils';
import type { SubdivisionDrilldownController } from '@/components/map/panel/use-subdivision-drilldown';
import { getCountryName } from '@/utils/countryCodes';
import { useLocale } from 'next-intl';
import { useRef, useState } from 'react';

// Escape typed into other inputs or overlays on the page belongs to them, not the panel
function isPanelEscape(target: EventTarget | null, panel: HTMLElement | null) {
  if (!(target instanceof Element) || target === document.body) return true;
  return Boolean(panel?.contains(target) || target.closest('.leaflet-container'));
}

export default function SubdivisionPanel({ drilldown }: { drilldown: SubdivisionDrilldownController }) {
  const { countryCode, regionCode, clearCountry, toggleRegion, clearRegion } = drilldown;
  const contentRef = useRef<HTMLDivElement>(null);
  const [displayCountry, setDisplayCountry] = useState(countryCode);
  // The last country stays mounted through the close animation
  if (countryCode && countryCode !== displayCountry) setDisplayCountry(countryCode);
  const locale = useLocale();

  if (!displayCountry) return null;

  const countryName = getCountryName(displayCountry, locale);

  return (
    <Dialog open={!!countryCode} onOpenChange={(isOpen) => !isOpen && clearCountry()} modal={false}>
      <DialogContent
        ref={contentRef}
        data-map-overlay='right'
        aria-describedby={undefined}
        onInteractOutside={(e) => e.preventDefault()}
        onEscapeKeyDown={(e) => {
          if (!isPanelEscape(e.target, contentRef.current)) e.preventDefault();
        }}
        onOpenAutoFocus={(e) => e.preventDefault()}
        className={cn(
          MAP_CARD_CLASS,
          'data-[state=closed]:slide-out-to-right-8 data-[state=open]:slide-in-from-right-8 top-auto right-4 bottom-4 left-auto z-20 flex max-h-[70vh] w-[400px] max-w-[calc(100vw-2rem)] translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden p-0',
        )}
      >
        <div className='border-b p-4 pr-10'>
          <DialogTitle className='flex items-center gap-2 overflow-hidden leading-tight'>
            <FlagIcon countryCode={displayCountry as FlagIconProps['countryCode']} countryName={countryName} />
            <span className='max-w-full truncate'>{countryName}</span>
          </DialogTitle>
        </div>
        <SubdivisionMapSection
          countryCode={displayCountry}
          regionCode={regionCode}
          onRegionToggle={toggleRegion}
          onRegionClear={clearRegion}
        />
      </DialogContent>
    </Dialog>
  );
}
