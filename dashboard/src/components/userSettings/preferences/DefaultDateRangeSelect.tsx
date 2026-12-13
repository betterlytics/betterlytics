'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { TIME_RANGE_PRESET_GROUPS, type TimeRangePresetValue } from '@/utils/timeRanges';
import { DEFAULT_INTERVAL } from '@/utils/filterSearchParams';

const DEFAULT_VALUE = '__default__';

type DefaultDateRangeSelectProps = {
  value: TimeRangePresetValue | null;
  onUpdate: (defaultDateRange: TimeRangePresetValue | null) => void;
  id?: string;
};

export function DefaultDateRangeSelect({ value, onUpdate, id }: DefaultDateRangeSelectProps) {
  const t = useTranslations('components.userSettings.preferences.dashboards');
  const tPresets = useTranslations('components.timeRange.presets');

  return (
    <Select
      value={value ?? DEFAULT_VALUE}
      onValueChange={(v) => onUpdate(v === DEFAULT_VALUE ? null : (v as TimeRangePresetValue))}
    >
      <SelectTrigger id={id} className='w-56 cursor-pointer'>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={DEFAULT_VALUE} className='cursor-pointer'>
          {t('defaultDateRangeDefault', { range: tPresets(DEFAULT_INTERVAL) })}
        </SelectItem>
        {TIME_RANGE_PRESET_GROUPS.map((values, idx) => (
          <React.Fragment key={idx}>
            <SelectSeparator />
            <SelectGroup>
              {values.map((preset) => (
                <SelectItem key={preset} value={preset} className='cursor-pointer'>
                  {tPresets(preset)}
                </SelectItem>
              ))}
            </SelectGroup>
          </React.Fragment>
        ))}
      </SelectContent>
    </Select>
  );
}
