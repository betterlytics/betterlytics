'use server';

import { UpdateUserNameData, UpdateUserNameSchema } from '@/entities/auth/user.entities';
import {
  AccountDeletionBlocker,
  UserSettings,
  UserSettingsUpdateSchema,
} from '@/entities/account/userSettings.entities';
import type { TimeRangePresetValue } from '@/utils/timeRanges';
import { withUserAuth, getCachedSession } from '@/auth/auth-actions';
import * as UserSettingsService from '@/services/account/userSettings.service';
import * as UserRepository from '@/repositories/postgres/user.repository';
import { countUserSessions, invalidateOtherUserSessions } from '@/services/session.service';
import { UserException } from '@/lib/exceptions';
import { revalidateReleasedStatusPages } from '@/lib/statusPageRevalidation';
import type { User } from '@/entities/auth/session.entities';
import { setLocaleCookie } from '@/constants/cookies';
import { Theme, AvatarMode } from '@prisma/client';
import type { SupportedLanguages } from '@/constants/i18n';

export const getUserSettingsAction = withUserAuth(async (user: User): Promise<UserSettings> => {
  return UserSettingsService.getUserSettings(user.id);
});

export const updateUserThemeAction = withUserAuth(
  async (user: User, input: { theme: Theme }): Promise<UserSettings> => {
    const payload = UserSettingsUpdateSchema.required().pick({ theme: true }).parse(input);
    return UserSettingsService.updateUserSettings(user.id, payload);
  },
);

export const updateUserLanguageAction = withUserAuth(
  async (user: User, input: { language: SupportedLanguages }): Promise<UserSettings> => {
    const payload = UserSettingsUpdateSchema.required().pick({ language: true }).parse(input);
    const result = await UserSettingsService.updateUserSettings(user.id, payload);
    await setLocaleCookie(payload.language);
    return result;
  },
);

export const updateUserTimezoneAction = withUserAuth(
  async (user: User, input: { timezone: string | null }): Promise<UserSettings> => {
    const payload = UserSettingsUpdateSchema.required().pick({ timezone: true }).parse(input);
    return UserSettingsService.updateUserSettings(user.id, payload);
  },
);

export const updateUserDefaultDateRangeAction = withUserAuth(
  async (user: User, input: { defaultDateRange: TimeRangePresetValue | null }): Promise<UserSettings> => {
    const payload = UserSettingsUpdateSchema.required().pick({ defaultDateRange: true }).parse(input);
    return UserSettingsService.updateUserSettings(user.id, payload);
  },
);

export const updateUserAvatarAction = withUserAuth(
  async (user: User, input: { avatar: AvatarMode }): Promise<UserSettings> => {
    const payload = UserSettingsUpdateSchema.required().pick({ avatar: true }).parse(input);
    return UserSettingsService.updateUserSettings(user.id, payload);
  },
);

export const updateUserMarketingEmailsAction = withUserAuth(
  async (user: User, input: { marketingEmails: boolean }): Promise<UserSettings> => {
    const payload = UserSettingsUpdateSchema.required().pick({ marketingEmails: true }).parse(input);
    return UserSettingsService.updateUserSettings(user.id, payload);
  },
);

export const getAccountDeletionBlockerAction = withUserAuth(
  async (user: User): Promise<AccountDeletionBlocker | null> => {
    return UserSettingsService.getAccountDeletionBlocker(user.id);
  },
);

export const deleteUserAccountAction = withUserAuth(async (user: User): Promise<void> => {
  revalidateReleasedStatusPages(await UserSettingsService.deleteUser(user.id));
});

export const updateUserNameAction = withUserAuth(
  async (user: User, data: UpdateUserNameData): Promise<void> => {
    const validatedData = UpdateUserNameSchema.parse(data);

    return await UserSettingsService.updateUser(user.id, validatedData);
  },
);

export const getActiveSessionCountAction = withUserAuth(async (user: User): Promise<number> => {
  return countUserSessions(user.id);
});

export const getUserOAuthProvidersAction = withUserAuth(async (user: User): Promise<string[]> => {
  return UserRepository.findUserOAuthProviders(user.id);
});

export const getPasswordStatusAction = withUserAuth(async (user: User): Promise<boolean> => {
  return Boolean(await UserRepository.findCredentialAccount(user.id));
});

export const signOutOtherSessionsAction = withUserAuth(async (user: User): Promise<{ revoked: number }> => {
  const currentSessionToken = (await getCachedSession())?.session.token;
  if (!currentSessionToken) {
    throw new UserException('No active session token found');
  }
  const revoked = await invalidateOtherUserSessions(user.id, currentSessionToken);
  return { revoked };
});
