import { z } from 'zod';
import { UserRole } from '@prisma/client';
import { SUPPORTED_LANGUAGES, SupportedLanguages } from '@/constants/i18n';
import { PasswordSchema } from './password.entities';

export const UserSchema = z.object({
  id: z.string(),
  name: z.string().nullable(),
  email: z.string(),
  role: z.nativeEnum(UserRole).nullable(),
  emailVerified: z.boolean().default(false),
  image: z.string().nullable().optional(),
  twoFactorEnabled: z.boolean().default(false),
  termsAcceptedVersion: z.number().nullable().optional(),
  termsAcceptedAt: z.date().nullable().optional(),
  changelogVersionSeen: z.string().optional().default('v0'),
  changelogSeenAt: z.date().nullable().optional(),
  onboardingCompletedAt: z.date().nullable().optional(),
  createdAt: z.date(),
  updatedAt: z.date(),
  lastActiveAt: z.date().nullable().optional(),
  disabledAt: z.date().nullable().optional(),
  deletedAt: z.date().nullable().optional(),
});

export const CreateUserSchema = z.object({
  email: z.string().email().toLowerCase(),
  name: z.string().nullable().optional(),
  passwordHash: z.string(),
  role: z.nativeEnum(UserRole).nullable().optional(),
  termsAcceptedVersion: z.number().nullable().optional(),
  termsAcceptedAt: z.date().nullable().optional(),
});

export const UpdateUserSchema = z.object({
  name: z.string().max(64).nullable().optional(),
});

export const UpdateUserNameSchema = z.object({
  name: z.string().min(1).max(64),
});

export const MAX_EMAIL_LENGTH = 254;

export const RegisterUserSchema = z.object({
  name: z.string().nullable().optional(),
  email: z
    .string()
    .email('Please enter a valid email address')
    .max(MAX_EMAIL_LENGTH, 'Email address is too long')
    .toLowerCase(),
  password: PasswordSchema,
  // Cloud only; self-host instances are not bound by our terms
  acceptedTerms: z.literal(true, { error: 'onboarding.account.termsOfServiceRequired' }).optional(),
  language: z.preprocess(
    (val) => (SUPPORTED_LANGUAGES.includes(val as SupportedLanguages) ? val : 'en'),
    z.enum(SUPPORTED_LANGUAGES).default('en'),
  ),
});

export const AuthenticatedUserSchema = UserSchema.extend({
  dashboardId: z.string(),
  siteId: z.string(),
});

export const UserWithoutDashboardCandidateSchema = z.object({
  userId: z.string(),
  email: UserSchema.shape.email,
  name: z.string().nullable(),
});

export type User = z.infer<typeof UserSchema>;
export type CreateUserData = z.infer<typeof CreateUserSchema>;
export type UpdateUserData = z.infer<typeof UpdateUserSchema>;
export type UpdateUserNameData = z.infer<typeof UpdateUserNameSchema>;
export type AuthenticatedUser = z.infer<typeof AuthenticatedUserSchema>;
export type UserWithoutDashboardCandidate = z.infer<typeof UserWithoutDashboardCandidateSchema>;
