'use client';

import { useEffect } from 'react';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { User, BookUser, TriangleAlert } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTheme } from 'next-themes';
import { useTranslations } from 'next-intl';
import type { AvatarMode } from '@prisma/client';
import UserSettingsSection from '../shared/UserSettingsSection';
import SettingRow from '../shared/SettingRow';
import type { SupportedLanguages } from '@/constants/i18n';
import { LanguageSelect } from '@/components/language/LanguageSelect';
import ExternalLink from '@/components/ExternalLink';
import UserThemeSelector from './UserThemeSelector';
import { TimezoneSelect } from './TimezoneSelect';
import { DefaultDateRangeSelect } from './DefaultDateRangeSelect';
import { useResolvedTimezone } from '@/hooks/use-resolved-timezone';
import { usePublicEnvironmentVariablesContext } from '@/contexts/PublicEnvironmentVariablesContextProvider';
import { useUserSettings } from '@/contexts/UserSettingsProvider';
import { useUserSettingsMutation } from '@/hooks/use-user-settings-mutation';
import {
  updateUserAvatarAction,
  updateUserDefaultDateRangeAction,
  updateUserLanguageAction,
  updateUserMarketingEmailsAction,
  updateUserThemeAction,
  updateUserTimezoneAction,
} from '@/app/actions/account/userSettings.action';

export default function UserPreferencesSettings() {
  const t = useTranslations('components.userSettings.preferences');
  const { PUBLIC_IS_CLOUD } = usePublicEnvironmentVariablesContext();
  const settings = useUserSettings();
  const { setTheme } = useTheme();
  const router = useRouter();

  useEffect(() => {
    setTheme(settings.theme);
  }, [settings.theme, setTheme]);

  const themeMutation = useUserSettingsMutation({ action: updateUserThemeAction });
  const languageMutation = useUserSettingsMutation({
    action: updateUserLanguageAction,
    onSuccess: () => router.refresh(),
  });
  const timezoneMutation = useUserSettingsMutation({ action: updateUserTimezoneAction });
  const { browserTimeZone } = useResolvedTimezone();
  const avatarMutation = useUserSettingsMutation({ action: updateUserAvatarAction });
  const defaultDateRangeMutation = useUserSettingsMutation({ action: updateUserDefaultDateRangeAction });
  const marketingEmailsMutation = useUserSettingsMutation({ action: updateUserMarketingEmailsAction });

  return (
    <div>
      <UserSettingsSection title={t('appearance.title')}>
        <SettingRow
          label={<Label htmlFor='theme'>{t('appearance.themeLabel')}</Label>}
          description={t('appearance.themeDescription')}
          action={
            <UserThemeSelector
              id='theme'
              value={settings.theme}
              onUpdate={(theme) => themeMutation.mutate({ theme })}
            />
          }
        />

        <SettingRow
          label={<Label htmlFor='avatar'>{t('avatar.label')}</Label>}
          description={t('avatar.description')}
          action={
            <Select
              value={settings.avatar}
              onValueChange={(v) => avatarMutation.mutate({ avatar: v as AvatarMode })}
            >
              <SelectTrigger id='avatar' className='w-32 cursor-pointer'>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value='default' className='cursor-pointer'>
                  <div className='flex items-center space-x-2'>
                    <User className='h-4 w-4' />
                    <span>{t('avatar.none')}</span>
                  </div>
                </SelectItem>
                <SelectItem value='gravatar' className='cursor-pointer'>
                  <div className='flex items-center space-x-2'>
                    <BookUser className='h-4 w-4' />
                    <span>{t('avatar.gravatar')}</span>
                  </div>
                </SelectItem>
              </SelectContent>
            </Select>
          }
          footer={
            settings.avatar === 'gravatar' && (
              <p className='text-muted-foreground text-xs text-pretty'>
                {t('avatar.noteIntro')}{' '}
                <ExternalLink
                  href='https://wordpress.com/tos/'
                  className='underline'
                  target='_blank'
                  rel='noopener noreferrer'
                >
                  {t('avatar.terms')}
                </ExternalLink>
                .
              </p>
            )
          }
        />
      </UserSettingsSection>

      <UserSettingsSection title={t('dashboards.title')}>
        <SettingRow
          label={<Label htmlFor='default-date-range'>{t('dashboards.defaultDateRange')}</Label>}
          description={t('dashboards.defaultDateRangeDescription')}
          action={
            <DefaultDateRangeSelect
              id='default-date-range'
              value={settings.defaultDateRange}
              onUpdate={(defaultDateRange) => defaultDateRangeMutation.mutate({ defaultDateRange })}
            />
          }
        />
      </UserSettingsSection>

      <UserSettingsSection title={t('localization.title')}>
        <SettingRow
          label={<Label htmlFor='language'>{t('localization.language')}</Label>}
          description={t('localization.languageDescription')}
          action={
            <LanguageSelect
              id='language'
              value={settings.language as SupportedLanguages}
              onUpdate={(language) => languageMutation.mutate({ language })}
            />
          }
        />

        <SettingRow
          label={<Label htmlFor='timezone'>{t('localization.timezone')}</Label>}
          description={t('localization.timezoneDescription')}
          action={
            <TimezoneSelect
              id='timezone'
              value={settings.timezone}
              onUpdate={(timezone) => timezoneMutation.mutate({ timezone })}
            />
          }
          footer={
            settings.timezone === null &&
            browserTimeZone === null && (
              <div className='flex items-start gap-2 rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-700 dark:text-amber-400'>
                <TriangleAlert className='mt-0.5 size-4 shrink-0' />
                <span>{t('localization.timezoneUndetected')}</span>
              </div>
            )
          }
        />
      </UserSettingsSection>

      {PUBLIC_IS_CLOUD && (
        <UserSettingsSection title={t('notifications.title')}>
          <SettingRow
            label={<Label htmlFor='marketing-emails'>{t('notifications.marketingEmails')}</Label>}
            description={t('notifications.marketingEmailsDescription')}
            action={
              <Switch
                id='marketing-emails'
                checked={settings.marketingEmails}
                onCheckedChange={(marketingEmails) => marketingEmailsMutation.mutate({ marketingEmails })}
                className='cursor-pointer'
              />
            }
          />
        </UserSettingsSection>
      )}
    </div>
  );
}
