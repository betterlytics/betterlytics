'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PermissionGate } from '@/components/tooltip/PermissionGate';
import { CreateApiKeyDialog } from './CreateApiKeyDialog';

interface CreateApiKeyButtonProps {
  dashboardId: string;
  endpointUrl: string;
}

export function CreateApiKeyButton({ dashboardId, endpointUrl }: CreateApiKeyButtonProps) {
  const t = useTranslations('dashboard.settings.apiKeys');
  const [isCreating, setIsCreating] = useState(false);

  return (
    <>
      <PermissionGate permission='canManageSettings'>
        {(disabled) => (
          <Button
            size='sm'
            className='shrink-0 cursor-pointer'
            disabled={disabled}
            onClick={() => setIsCreating(true)}
          >
            <Plus className='size-4' />
            {t('create')}
          </Button>
        )}
      </PermissionGate>
      {isCreating && (
        <CreateApiKeyDialog
          dashboardId={dashboardId}
          endpointUrl={endpointUrl}
          onClose={() => setIsCreating(false)}
        />
      )}
    </>
  );
}
