'use client';

import React from 'react';
import { TIME_RANGE_PRESETS, TIME_RANGE_PRESET_GROUPS, TimeRangeValue, TimeRangePreset } from '@/utils/timeRanges';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { useTranslations } from 'next-intl';
import { PermissionGate } from '../tooltip/PermissionGate';

interface QuickSelectSectionProps {
  selectedRange: TimeRangeValue;
  onRangeSelect: (value: TimeRangeValue) => void;
  allowedValues?: Array<Exclude<TimeRangeValue, 'custom'>>;
}

export function QuickSelectSection({ selectedRange, onRangeSelect, allowedValues }: QuickSelectSectionProps) {
  const t = useTranslations('components.timeRange');

  const isNonCustomPreset = (
    preset: TimeRangePreset,
  ): preset is TimeRangePreset & { value: Exclude<TimeRangeValue, 'custom'> } => preset.value !== 'custom';
  const byValue = new Map(TIME_RANGE_PRESETS.filter(isNonCustomPreset).map((p) => [p.value, p]));

  const renderButton = (value: Exclude<TimeRangeValue, 'custom'>) => {
    const preset = byValue.get(value);
    if (!preset) return null;
    const isAllowed = !allowedValues || allowedValues.includes(value);
    return (
      <PermissionGate allowViewer key={preset.value} when={!isAllowed}>
        {(isDisabled) => (
          <Button
            variant={selectedRange === preset.value ? 'default' : 'ghost'}
            onClick={() => {
              if (isDisabled) return;
              onRangeSelect(preset.value);
            }}
            className='h-8 w-full cursor-pointer justify-start rounded-sm px-2 text-center'
            disabled={isDisabled}
          >
            {t(`presets.${preset.value}`)}
          </Button>
        )}
      </PermissionGate>
    );
  };

  return (
    <div className='m-0 grid grid-cols-1 gap-1'>
      {TIME_RANGE_PRESET_GROUPS.map((values, idx) => (
        <React.Fragment key={idx}>
          {values.map((v) => renderButton(v))}
          {idx < TIME_RANGE_PRESET_GROUPS.length - 1 && <Separator className='my-0' />}
        </React.Fragment>
      ))}
    </div>
  );
}
