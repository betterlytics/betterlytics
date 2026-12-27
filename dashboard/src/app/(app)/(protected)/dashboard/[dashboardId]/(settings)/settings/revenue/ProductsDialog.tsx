'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import type { PaidProduct } from '@/entities/payments/paymentSettings.entities';

type ProductsDialogProps = {
  name: string;
  /** Empty when every product counts. */
  chosen: string[];
  products: PaidProduct[];
  isPending: boolean;
  onClose: () => void;
  onSave: (productIds: string[]) => void;
};

/** For an account that sells for several sites, so that each dashboard only shows its own part. */
export function ProductsDialog({ name, chosen, products, isPending, onClose, onSave }: ProductsDialogProps) {
  const t = useTranslations('revenue.settings.productsDialog');
  const [countsAll, setCountsAll] = useState(chosen.length === 0);
  const [selected, setSelected] = useState(() => new Set(chosen));

  // One that was chosen stays in the list, also when its payments are too old to be kept
  const known = new Map(products.map((product) => [product.id, product.name]));
  const options = [...new Set([...known.keys(), ...chosen])];
  const names = products.map((product) => product.name);
  const sharesItsName = (id: string) => names.filter((name) => name && name === known.get(id)).length > 1;

  const toggle = (id: string, isSelected: boolean) => {
    const next = new Set(selected);
    if (isSelected) next.add(id);
    else next.delete(id);
    setSelected(next);
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !isPending && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('title')}</DialogTitle>
          <DialogDescription>{t('description', { name })}</DialogDescription>
        </DialogHeader>

        <div className='flex items-center justify-between gap-4'>
          <Label htmlFor='count-all-products'>{t('all')}</Label>
          <Switch
            id='count-all-products'
            className='cursor-pointer'
            checked={countsAll}
            disabled={isPending}
            onCheckedChange={setCountsAll}
          />
        </div>

        {!countsAll &&
          (options.length > 0 ? (
            <>
              <ul className='max-h-72 space-y-2 overflow-y-auto'>
                {options.map((id) => (
                  <li key={id} className='flex items-center gap-2'>
                    <Checkbox
                      id={`product-${id}`}
                      className='cursor-pointer'
                      checked={selected.has(id)}
                      disabled={isPending}
                      onCheckedChange={(value) => toggle(id, value === true)}
                    />
                    <Label
                      htmlFor={`product-${id}`}
                      className='min-w-0 cursor-pointer flex-wrap gap-x-2 gap-y-0 leading-normal font-normal'
                    >
                      <span className='min-w-0 break-words'>{known.get(id) || id}</span>
                      {sharesItsName(id) && (
                        <span className='text-muted-foreground font-mono text-xs break-all'>{id}</span>
                      )}
                    </Label>
                  </li>
                ))}
              </ul>
              <p className='text-muted-foreground text-xs'>{t('later')}</p>
            </>
          ) : (
            <p className='text-muted-foreground text-sm'>{t('empty')}</p>
          ))}

        <DialogFooter>
          <Button variant='outline' className='cursor-pointer' disabled={isPending} onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button
            className='cursor-pointer'
            disabled={isPending || (!countsAll && selected.size === 0)}
            onClick={() => onSave(countsAll ? [] : [...selected])}
          >
            {t('save')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
