import { z } from 'zod';
import { Theme, AvatarMode } from '@prisma/client';

import { SUPPORTED_LANGUAGES } from '@/constants/i18n';
import { env } from '@/lib/env';
import { normalizeTimezone } from '@/utils/timezone';
import { TIME_RANGE_VALUES } from '@/utils/timeRanges';

// null means auto-detect from the browser
const TimezoneSettingSchema = z.string().transform(normalizeTimezone).pipe(z.string()).nullable();

// null means the global default range
const DefaultDateRangeSettingSchema = z.enum(TIME_RANGE_VALUES).exclude(['custom']).nullable();

export const UserSettingsSchema = z
  .object({
    id: z.string(),
    userId: z.string(),

    theme: z.nativeEnum(Theme),
    language: z.enum(SUPPORTED_LANGUAGES),
    // A stored zone this server rejects reads as Auto-detect instead of failing the page
    timezone: TimezoneSettingSchema.catch(null),
    avatar: z.nativeEnum(AvatarMode),
    // A stored range that is no longer a preset reads as the global default
    defaultDateRange: DefaultDateRangeSettingSchema.catch(null),

    emailNotifications: z.boolean(),
    marketingEmails: z.boolean(),

    createdAt: z.date(),
    updatedAt: z.date(),
  })
  .strict();

export const UserSettingsCreateSchema = z
  .object({
    userId: z.string(),
    theme: z.nativeEnum(Theme),
    avatar: z.nativeEnum(AvatarMode),
    language: z.enum(SUPPORTED_LANGUAGES).default('en'),
    timezone: TimezoneSettingSchema.default(null),
    defaultDateRange: DefaultDateRangeSettingSchema.default(null),
    emailNotifications: z.boolean(),
    marketingEmails: z.boolean(),
  })
  .strict();

export const UserSettingsUpdateSchema = UserSettingsSchema
  .pick({
    theme: true,
    language: true,
    avatar: true,
    emailNotifications: true,
    marketingEmails: true,
  })
  .extend({ timezone: TimezoneSettingSchema, defaultDateRange: DefaultDateRangeSettingSchema })
  .partial();

// Default user settings matching database defaults
export const DEFAULT_USER_SETTINGS: Omit<UserSettings, 'id' | 'userId' | 'createdAt' | 'updatedAt'> = {
  theme: Theme.system,
  language: env.NEXT_PUBLIC_DEFAULT_LANGUAGE,
  timezone: null,
  avatar: AvatarMode.default,
  defaultDateRange: null,
  emailNotifications: true,
  marketingEmails: false,
};

export type UserSettingsUpdate = z.infer<typeof UserSettingsUpdateSchema>;
export type UserSettings = z.infer<typeof UserSettingsSchema>;
export type UserSettingsCreate = z.infer<typeof UserSettingsCreateSchema>;

export type AccountDeletionBlocker = 'last_admin' | 'last_user';

// Never leave a self-host instance without an enabled admin or without any enabled user; signup does
// not reopen. Counts only include enabled accounts, so removing an already disabled one never blocks.
export function resolveAccountDeletionBlocker(
  target: { role: string | null; deletedAt?: Date | null; disabledAt?: Date | null },
  counts: { activeAdmins: number; activeUsers: number },
): AccountDeletionBlocker | null {
  if (target.deletedAt || target.disabledAt) return null;
  if (target.role === 'admin' && counts.activeAdmins <= 1) return 'last_admin';
  return counts.activeUsers <= 1 ? 'last_user' : null;
}

export type OwnedDashboardsDisposal = { mode: 'delete' } | { mode: 'transfer'; toUserId: string };

export type AccountDeletionOutcome = AccountDeletionBlocker | 'invalid_recipient' | null;
