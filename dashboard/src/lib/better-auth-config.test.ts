import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as bcrypt from 'bcrypt';
import { getIP } from 'better-auth/api';
import { auth, getEnabledOAuthProviders } from '@/lib/better-auth';
import { env } from '@/lib/env';
import { createDefaultUserSettings, getUserSettings } from '@/services/account/userSettings.service';
import { createFreeSubscriptionForUser } from '@/services/billing/subscription.service';
import { sendVerificationEmail } from '@/services/account/verification.service';
import { enqueueEmail } from '@/services/email/email.service';
import { setLocaleCookie } from '@/constants/cookies';
import { isFeatureEnabled } from '@/lib/feature-flags';
import {
  findUserById,
  findUserByEmail,
  findCredentialAccount,
  touchUserLastActive,
} from '@/repositories/postgres/user.repository';
import { makeUser, hashPassword } from '@/test/auth-fixtures';
import { CURRENT_TERMS_VERSION } from '@/constants/legal';
import { VERIFICATION_EMAIL_THROTTLED } from '@/constants/auth';
import { resetTokenStoredIdentifier } from '@/services/auth/passwordReset.service';
import { deleteUserResetTokens, findResetTokenUserId } from '@/repositories/postgres/resetToken.repository';
import { getSignupAllowance } from '@/services/auth/signupGate.service';
import { APIError, getSessionFromCtx } from 'better-auth/api';
import { isMcpOAuthEnabled } from '@/mcp/auth/oauth';
import { MCP_OAUTH_SCOPES } from '@/mcp/auth/scopes';
import { widenMcpClientScopes } from '@/repositories/postgres/mcpGrant.repository';
import { revokeAllMcpConnections } from '@/services/auth/mcpConnections.service';

vi.mock('@/lib/env', () => ({
  env: {
    AUTH_URL: 'http://localhost:3000',
    AUTH_SECRET: 'test-auth-secret',
    AUTH_TRUSTED_PROXIES: ['172.18.0.1'],
    PUBLIC_BASE_URL: 'http://localhost:3000',
    IS_CLOUD: true,
    GITHUB_ID: '',
    GITHUB_SECRET: '',
    GOOGLE_CLIENT_ID: '',
    GOOGLE_CLIENT_SECRET: '',
  },
}));
vi.mock('@/lib/postgres', () => ({
  default: {},
}));
vi.mock('@/lib/better-auth-prisma', () => ({
  authPrisma: {},
}));
vi.mock('@/repositories/postgres/session.repository', () => ({
  deleteOtherUserSessions: vi.fn(),
  countUserSessions: vi.fn(),
}));
vi.mock('@/repositories/postgres/user.repository', () => ({
  findUserById: vi.fn(),
  findUserByEmail: vi.fn(),
  findCredentialAccount: vi.fn(),
  touchUserLastActive: vi.fn(),
}));
vi.mock('@/repositories/postgres/resetToken.repository', () => ({
  RESET_TOKEN_PREFIX: 'reset-password:',
  findResetTokenUserId: vi.fn(),
  deleteUserResetTokens: vi.fn(),
}));
vi.mock('@/repositories/postgres/mcpGrant.repository', () => ({
  widenMcpClientScopes: vi.fn(),
}));
vi.mock('@/services/auth/mcpConnections.service', () => ({
  revokeAllMcpConnections: vi.fn(),
}));
vi.mock('@/services/auth/signupGate.service', () => ({
  getSignupAllowance: vi.fn(),
}));
vi.mock('@/services/account/userSettings.service', () => ({
  createDefaultUserSettings: vi.fn(),
  getUserSettings: vi.fn(),
}));
vi.mock('@/services/billing/subscription.service', () => ({
  createFreeSubscriptionForUser: vi.fn(),
}));
vi.mock('@/services/account/verification.service', () => ({
  sendVerificationEmail: vi.fn(),
  VERIFICATION_LINK_EXPIRY_SECONDS: 86400,
}));
vi.mock('better-auth/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('better-auth/api')>()),
  getSessionFromCtx: vi.fn(),
}));
vi.mock('@/services/email/email.service', () => ({
  enqueueEmail: vi.fn(),
}));
vi.mock('@/services/email/recipient-key.service', () => ({
  createUserRecipientKey: vi.fn((userId: string) => `user:${userId}`),
}));
vi.mock('@/constants/cookies', () => ({
  setLocaleCookie: vi.fn(),
}));
vi.mock('@/lib/feature-flags', () => ({
  isFeatureEnabled: vi.fn(),
}));
vi.mock('@/mcp/auth/oauth', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/mcp/auth/oauth')>()),
  isMcpOAuthEnabled: vi.fn(() => false),
}));

beforeEach(() => {
  vi.clearAllMocks();
});

describe('password hashing (bcrypt compatibility)', () => {
  const PASSWORD = 'Correct-horse-1';

  it('verifies a pre-migration bcrypt hash', async () => {
    const legacyHash = hashPassword(PASSWORD);

    expect(await auth.options.emailAndPassword!.password!.verify!({ hash: legacyHash, password: PASSWORD })).toBe(
      true,
    );
    expect(
      await auth.options.emailAndPassword!.password!.verify!({ hash: legacyHash, password: 'Wrong-password-1' }),
    ).toBe(false);
  });

  it('hashes new passwords with bcrypt (single format in the database, forever)', async () => {
    const hash = await auth.options.emailAndPassword!.password!.hash!(PASSWORD);

    expect(hash).toMatch(/^\$2[aby]\$/);
    expect(await bcrypt.compare(PASSWORD, hash)).toBe(true);
  });

  it('lets passwords from before the 100-character policy reach the hash check', () => {
    expect(auth.options.emailAndPassword).toMatchObject({
      enabled: true,
      minPasswordLength: 8,
      maxPasswordLength: 1024,
    });
  });
});

describe('session configuration', () => {
  it('uses the 30-day/24-hour lifetimes pinned by session.service', () => {
    expect(auth.options.session).toMatchObject({
      expiresIn: 30 * 24 * 60 * 60,
      updateAge: 24 * 60 * 60,
    });
  });
});

describe('client IP resolution', () => {
  it('skips the trusted proxy hop from AUTH_TRUSTED_PROXIES', () => {
    expect(getIP(new Headers({ 'x-forwarded-for': '203.0.113.7, 172.18.0.1' }), auth.options)).toBe('203.0.113.7');
  });
});

describe('plugins and providers', () => {
  it('registers the twoFactor plugin', () => {
    expect(auth.options.plugins!.some((p) => p.id === 'two-factor')).toBe(true);
  });

  it('is branded for authenticator apps', () => {
    expect(auth.options.appName).toBe('Betterlytics');
  });

  it('reports OAuth providers as disabled when their env vars are missing', () => {
    expect(getEnabledOAuthProviders()).toEqual({ google: false, github: false });
    expect(auth.options.socialProviders).toEqual({});
  });

  it('carries the custom identity fields on the user model', () => {
    expect(Object.keys(auth.options.user!.additionalFields!)).toEqual(
      expect.arrayContaining([
        'role',
        'onboardingCompletedAt',
        'termsAcceptedAt',
        'termsAcceptedVersion',
        'changelogVersionSeen',
        'githubStarPromptState',
      ]),
    );
  });
});

describe('user create before hook (sign-up field stamping)', () => {
  type BeforeHook = (user: unknown, ctx?: unknown) => Promise<{ data: Record<string, unknown> } | undefined>;
  const runBeforeCreateHook = (user: unknown, ctx?: unknown) =>
    (auth.options.databaseHooks!.user!.create!.before as unknown as BeforeHook)(user, ctx);

  beforeEach(() => {
    vi.mocked(getSignupAllowance).mockResolvedValue('registration_enabled');
  });

  describe('registration gate', () => {
    const signup = { ...makeUser(), email: 'new@example.com', emailVerified: false };

    it('refuses the row with SIGNUP_DISABLED when nothing permits this sign-up', async () => {
      vi.mocked(getSignupAllowance).mockResolvedValue(null);

      await expect(runBeforeCreateHook(signup, { path: '/sign-up/email', body: {} })).rejects.toMatchObject({
        statusCode: 403,
        body: { code: 'SIGNUP_DISABLED' },
      });
      expect(getSignupAllowance).toHaveBeenCalledWith({
        email: 'new@example.com',
        inviteToken: undefined,
        emailVerified: false,
      });
    });

    it('applies to OAuth sign-ups as well, since the static disableSignUp flags are gone', async () => {
      vi.mocked(getSignupAllowance).mockResolvedValue(null);

      await expect(
        runBeforeCreateHook({ ...signup, emailVerified: true }, { path: '/callback/github' }),
      ).rejects.toMatchObject({ statusCode: 403 });
      expect(getSignupAllowance).toHaveBeenCalledWith(expect.objectContaining({ emailVerified: true }));
      expect('disableSignUp' in (auth.options.emailAndPassword ?? {})).toBe(false);
    });

    it.each(['invited', 'first_user'] as const)(
      'lets a %s sign-up through with registration closed',
      async (why) => {
        vi.mocked(getSignupAllowance).mockResolvedValue(why);

        const result = await runBeforeCreateHook(signup, {
          path: '/sign-up/email',
          body: { acceptedTerms: true, invite: 'tok-1' },
        });

        expect(result!.data.email).toBe('new@example.com');
        expect(getSignupAllowance).toHaveBeenCalledWith(expect.objectContaining({ inviteToken: 'tok-1' }));
      },
    );

    it('makes the first account the instance admin', async () => {
      vi.mocked(getSignupAllowance).mockResolvedValue('first_user');

      const result = await runBeforeCreateHook({ ...signup, role: null }, { path: '/sign-up/email', body: {} });

      expect(result!.data.role).toBe('admin');
    });

    it.each(['invited', 'registration_enabled'] as const)(
      'leaves the role unset for a %s sign-up',
      async (why) => {
        vi.mocked(getSignupAllowance).mockResolvedValue(why);

        const result = await runBeforeCreateHook({ ...signup, role: null }, { path: '/sign-up/email', body: {} });

        expect(result!.data.role).toBeNull();
      },
    );
  });

  it('stamps terms acceptance on email/password sign-ups', async () => {
    const result = await runBeforeCreateHook(
      { ...makeUser(), emailVerified: false },
      { path: '/sign-up/email', body: { acceptedTerms: true } },
    );

    expect(result!.data.termsAcceptedAt).toBeInstanceOf(Date);
    expect(result!.data.termsAcceptedVersion).toBe(CURRENT_TERMS_VERSION);
  });

  it('leaves terms unstamped when the sign-up did not accept them (self-host)', async () => {
    const result = await runBeforeCreateHook(
      { ...makeUser(), emailVerified: false, termsAcceptedAt: null, termsAcceptedVersion: null },
      { path: '/sign-up/email', body: {} },
    );

    expect(result!.data.termsAcceptedAt).toBeNull();
    expect(result!.data.termsAcceptedVersion).toBeNull();
  });

  it('normalizes a blank sign-up name to null', async () => {
    const result = await runBeforeCreateHook(
      { ...makeUser(), name: '  ', emailVerified: false },
      { path: '/sign-up/email', body: { acceptedTerms: true } },
    );

    expect(result!.data.name).toBeNull();
  });

  it('mirrors provider-verified emails into emailVerifiedAt (OAuth)', async () => {
    const oauthUser = { id: 'user-1', email: 'user@example.com', name: 'Test User', emailVerified: true };

    const result = await runBeforeCreateHook(oauthUser, { path: '/callback/github' });

    expect(result!.data.emailVerifiedAt).toBeInstanceOf(Date);
    expect(result!.data.termsAcceptedAt).toBeUndefined();
  });

  it('stamps neither emailVerifiedAt nor terms on unverified OAuth users', async () => {
    const oauthUser = { id: 'user-1', email: 'user@example.com', name: 'Test User', emailVerified: false };

    const result = await runBeforeCreateHook(oauthUser, { path: '/callback/github' });

    expect(result!.data.emailVerifiedAt).toBeUndefined();
    expect(result!.data.termsAcceptedAt).toBeUndefined();
    expect(result!.data.createdAt).toBeInstanceOf(Date);
  });
});

describe('user create hook (onboarding side effects)', () => {
  const hookUser = { ...makeUser(), emailVerified: false } as never;

  function runCreateHook(user = hookUser, ctx?: unknown) {
    return auth.options.databaseHooks!.user!.create!.after!(user, ctx as never);
  }

  beforeEach(() => {
    vi.mocked(findUserById).mockResolvedValue(makeUser());
  });

  it('does nothing when the user row was rolled back with the sign-up transaction', async () => {
    vi.mocked(findUserById).mockResolvedValue(null);
    vi.mocked(isFeatureEnabled).mockReturnValue(true);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    await runCreateHook();

    expect(createFreeSubscriptionForUser).not.toHaveBeenCalled();
    expect(createDefaultUserSettings).not.toHaveBeenCalled();
    expect(sendVerificationEmail).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('rolled back'), { userId: 'user-1' });
    warn.mockRestore();
  });

  it('provisions a starter subscription and default settings for new users', async () => {
    vi.mocked(isFeatureEnabled).mockReturnValue(false);

    await runCreateHook();

    expect(createFreeSubscriptionForUser).toHaveBeenCalledWith('user-1');
    expect(createDefaultUserSettings).toHaveBeenCalledWith('user-1', undefined);
  });

  it('creates settings with the language the user signed up in', async () => {
    vi.mocked(isFeatureEnabled).mockReturnValue(false);

    await runCreateHook(hookUser, { path: '/sign-up/email', body: { acceptedTerms: true, language: 'da' } });

    expect(createDefaultUserSettings).toHaveBeenCalledWith('user-1', 'da');
  });

  it('falls back to the default language when the sign-up language is unsupported', async () => {
    vi.mocked(isFeatureEnabled).mockReturnValue(false);

    await runCreateHook(hookUser, { path: '/sign-up/email', body: { acceptedTerms: true, language: 'xx' } });

    expect(createDefaultUserSettings).toHaveBeenCalledWith('user-1', undefined);
  });

  it('swallows side-effect failures (user creation must not fail)', async () => {
    vi.mocked(isFeatureEnabled).mockReturnValue(false);
    vi.mocked(createFreeSubscriptionForUser).mockRejectedValue(new Error('db down'));

    await expect(runCreateHook()).resolves.toBeUndefined();
    expect(createDefaultUserSettings).toHaveBeenCalled();
  });
});

describe('email verification (better-auth module)', () => {
  it('sends on sign-up with a 24h link expiry and no auto sign-in', () => {
    expect(auth.options.emailVerification!.sendOnSignUp).toBe(true);
    expect(auth.options.emailVerification!.expiresIn).toBe(86400);
    expect('autoSignInAfterVerification' in auth.options.emailVerification!).toBe(false);
  });

  it.each([
    ['sign-up', 'https://app.test/api/auth/verify-email?token=jwt&callbackURL=%2F'],
    ['OAuth', 'https://app.test/api/auth/verify-email?token=jwt&callbackURL=%2Fdashboards'],
  ])('always points the %s link back at our verify-email page', async (_, url) => {
    await auth.options.emailVerification!.sendVerificationEmail!({
      user: { id: 'user-1', email: 'user@example.com', name: 'Test User' },
      url,
      token: 'jwt',
    } as never);

    expect(sendVerificationEmail).toHaveBeenCalledWith(
      { id: 'user-1', email: 'user@example.com', name: 'Test User' },
      'https://app.test/api/auth/verify-email?token=jwt&callbackURL=%2Fverify-email%3Fverified%3D1',
    );
  });
});

describe('after hook (a throttled resend, signed out)', () => {
  type AfterHook = (ctx: {
    path: string;
    context: { returned: unknown };
    json: (data: unknown) => unknown;
  }) => Promise<unknown>;
  const runAfterHook = (path: string, returned: unknown) =>
    (auth.options.hooks!.after as unknown as AfterHook)({ path, context: { returned }, json: (data) => data });
  const throttled = () =>
    new APIError('TOO_MANY_REQUESTS', { message: 'sent recently', code: VERIFICATION_EMAIL_THROTTLED });

  it('answers signed out exactly as for an unknown address, so the throttle names no account', async () => {
    vi.mocked(getSessionFromCtx).mockResolvedValue(null);

    const response = (await runAfterHook('/send-verification-email', throttled())) as Response;

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: true });
  });

  it('keeps the throttle for a signed-in account', async () => {
    vi.mocked(getSessionFromCtx).mockResolvedValue({ user: { id: 'user-1' } } as never);

    await expect(runAfterHook('/send-verification-email', throttled())).resolves.toBeUndefined();
  });

  it('leaves every other answer alone', async () => {
    vi.mocked(getSessionFromCtx).mockResolvedValue(null);

    await expect(
      runAfterHook('/send-verification-email', new APIError('BAD_REQUEST', { code: 'EMAIL_MISMATCH' })),
    ).resolves.toBeUndefined();
    await expect(runAfterHook('/send-verification-email', { status: true })).resolves.toBeUndefined();
    await expect(runAfterHook('/request-password-reset', throttled())).resolves.toBeUndefined();
  });
});

describe('user update before hook (emailVerifiedAt sync)', () => {
  type BeforeHook = (user: unknown) => Promise<{ data: Record<string, unknown> } | undefined>;
  const runBeforeUpdateHook = (user: unknown) =>
    (auth.options.databaseHooks!.user!.update!.before as unknown as BeforeHook)(user);

  it('stamps emailVerifiedAt when a write flips emailVerified', async () => {
    const result = await runBeforeUpdateHook({ emailVerified: true });

    expect(result!.data.emailVerified).toBe(true);
    expect(result!.data.emailVerifiedAt).toBeInstanceOf(Date);
  });

  it('leaves unrelated updates untouched', async () => {
    expect(await runBeforeUpdateHook({ name: 'New Name' })).toBeUndefined();
  });
});

describe('session create hook (locale sync)', () => {
  const SESSION = { userId: 'user-1' } as never;

  function runSessionHook() {
    return auth.options.databaseHooks!.session!.create!.after!(SESSION);
  }

  it('applies the saved language on sign-in for existing users', async () => {
    vi.mocked(findUserById).mockResolvedValue(makeUser({ createdAt: new Date(Date.now() - 3_600_000) }));
    vi.mocked(getUserSettings).mockResolvedValue({ language: 'da' } as never);

    await runSessionHook();

    expect(setLocaleCookie).toHaveBeenCalledWith('da');
  });

  it("leaves the locale alone on a brand-new user's first sign-in", async () => {
    vi.mocked(findUserById).mockResolvedValue(makeUser({ createdAt: new Date() }));

    await runSessionHook();

    expect(getUserSettings).not.toHaveBeenCalled();
    expect(setLocaleCookie).not.toHaveBeenCalled();
  });

  it('does not fail session creation when the locale sync throws', async () => {
    vi.mocked(findUserById).mockResolvedValue(makeUser({ createdAt: new Date(Date.now() - 3_600_000) }));
    vi.mocked(getUserSettings).mockRejectedValue(new Error('db down'));

    await expect(runSessionHook()).resolves.toBeUndefined();
  });
});

describe('session hooks (disabled accounts and last activity)', () => {
  const SESSION = { userId: 'user-1' } as never;

  const runBeforeCreate = () => auth.options.databaseHooks!.session!.create!.before!(SESSION);
  const runAfterCreate = () => auth.options.databaseHooks!.session!.create!.after!(SESSION);
  const runAfterUpdate = () => auth.options.databaseHooks!.session!.update!.after!(SESSION);

  it('refuses a session for a disabled account, on every sign-in path', async () => {
    vi.mocked(findUserById).mockResolvedValue(makeUser({ disabledAt: new Date() }));

    await expect(runBeforeCreate()).rejects.toMatchObject({ statusCode: 403, body: { code: 'ACCOUNT_DISABLED' } });
  });

  it('lets enabled accounts sign in', async () => {
    vi.mocked(findUserById).mockResolvedValue(makeUser());

    await expect(runBeforeCreate()).resolves.toBeUndefined();
  });

  it('records activity when a session is created or refreshed', async () => {
    vi.mocked(findUserById).mockResolvedValue(makeUser({ createdAt: new Date() }));

    await runAfterCreate();
    await runAfterUpdate();

    expect(touchUserLastActive).toHaveBeenCalledTimes(2);
    expect(touchUserLastActive).toHaveBeenCalledWith('user-1');
  });

  it('never fails a sign-in or refresh because activity could not be recorded', async () => {
    vi.mocked(touchUserLastActive).mockRejectedValue(new Error('db down'));

    await expect(runAfterUpdate()).resolves.toBeUndefined();
  });
});

describe('before hook (closed better-auth endpoints)', () => {
  type BeforeHook = (ctx: { path: string; body?: unknown; json: (data: unknown) => unknown }) => Promise<unknown>;
  const runBeforeHook = (path: string, body: unknown = {}) =>
    (auth.options.hooks!.before as unknown as BeforeHook)({ path, body, json: (data) => data });

  beforeEach(() => {
    vi.mocked(getSignupAllowance).mockResolvedValue('registration_enabled');
  });

  it('refuses a closed sign-up before better-auth looks the email up', async () => {
    vi.mocked(getSignupAllowance).mockResolvedValue(null);

    await expect(
      runBeforeHook('/sign-up/email', {
        email: 'stranger@example.com',
        password: 'Correct-horse-1',
        acceptedTerms: true,
      }),
    ).rejects.toMatchObject({ statusCode: 403, body: { code: 'SIGNUP_DISABLED' } });
    expect(getSignupAllowance).toHaveBeenCalledWith({ email: 'stranger@example.com', inviteToken: undefined });
    expect(findUserByEmail).not.toHaveBeenCalled();
  });

  it('/update-user returns 404 (profile mutations run through our server actions)', async () => {
    await expect(runBeforeHook('/update-user')).rejects.toMatchObject({ statusCode: 404 });
  });

  it('leaves the live endpoints alone', async () => {
    vi.mocked(findUserByEmail).mockResolvedValue(makeUser());
    vi.mocked(findCredentialAccount).mockResolvedValue({ id: 'account-1' });

    await expect(runBeforeHook('/sign-in/email', { email: 'user@example.com' })).resolves.toBeUndefined();
    await expect(runBeforeHook('/request-password-reset', { email: 'user@example.com' })).resolves.toBeUndefined();
    await expect(runBeforeHook('/reset-password', { newPassword: 'Correct-horse-1' })).resolves.toBeUndefined();
  });

  describe('reset request guard (OAuth-only accounts)', () => {
    const body = { email: 'user@example.com' };

    it('short-circuits with the unknown-email response so no token is minted', async () => {
      vi.mocked(findUserByEmail).mockResolvedValue(makeUser());
      vi.mocked(findCredentialAccount).mockResolvedValue(null);

      await expect(runBeforeHook('/request-password-reset', body)).resolves.toEqual({
        status: true,
        message: 'If this email exists in our system, check your email for the reset link',
      });
      expect(findUserByEmail).toHaveBeenCalledWith('user@example.com');
    });

    it('gives disabled accounts the same unknown-email response, minting no token', async () => {
      vi.mocked(findUserByEmail).mockResolvedValue(makeUser({ disabledAt: new Date() }));
      vi.mocked(findCredentialAccount).mockResolvedValue({ id: 'account-1' });

      await expect(runBeforeHook('/request-password-reset', body)).resolves.toEqual({
        status: true,
        message: 'If this email exists in our system, check your email for the reset link',
      });
    });

    it('lets unknown emails through to better-auth (which fakes the same response)', async () => {
      vi.mocked(findUserByEmail).mockResolvedValue(null);

      await expect(runBeforeHook('/request-password-reset', body)).resolves.toBeUndefined();
      expect(findCredentialAccount).not.toHaveBeenCalled();
    });
  });

  it.each([{}, { revokeOtherSessions: false }])(
    'forces revokeOtherSessions on /change-password even when the client sends %o',
    async (flags) => {
      await expect(
        runBeforeHook('/change-password', { currentPassword: 'old', newPassword: 'Correct-horse-1', ...flags }),
      ).resolves.toEqual({
        context: {
          body: { currentPassword: 'old', newPassword: 'Correct-horse-1', revokeOtherSessions: true },
        },
      });
    },
  );

  describe('reset redemption guard (OAuth-only accounts)', () => {
    const body = { token: 'raw-token', newPassword: 'Correct-horse-1' };

    it('rejects redemption when the token belongs to an account without a password', async () => {
      vi.mocked(findResetTokenUserId).mockResolvedValue('user-1');
      vi.mocked(findCredentialAccount).mockResolvedValue(null);

      await expect(runBeforeHook('/reset-password', body)).rejects.toMatchObject({
        statusCode: 400,
        body: { code: 'INVALID_TOKEN' },
      });
      expect(findResetTokenUserId).toHaveBeenCalledWith(resetTokenStoredIdentifier('raw-token'));
    });

    it('rejects redemption for a disabled account, even with a link issued before it was disabled', async () => {
      vi.mocked(findResetTokenUserId).mockResolvedValue('user-1');
      vi.mocked(findUserById).mockResolvedValueOnce(makeUser({ disabledAt: new Date() }));
      vi.mocked(findCredentialAccount).mockResolvedValue({ id: 'account-1' } as never);

      await expect(runBeforeHook('/reset-password', body)).rejects.toMatchObject({
        statusCode: 400,
        body: { code: 'INVALID_TOKEN' },
      });
    });

    it('lets credential accounts and unknown tokens through to better-auth', async () => {
      vi.mocked(findResetTokenUserId).mockResolvedValue('user-1');
      vi.mocked(findCredentialAccount).mockResolvedValue({ id: 'account-1' } as never);
      await expect(runBeforeHook('/reset-password', body)).resolves.toBeUndefined();

      vi.mocked(findResetTokenUserId).mockResolvedValue(null);
      await expect(runBeforeHook('/reset-password', body)).resolves.toBeUndefined();
    });
  });

  it.each([
    ['/change-password', { newPassword: 'no-uppercase-1' }],
    ['/sign-up/email', { password: 'no-uppercase-1', acceptedTerms: true }],
    ['/reset-password', { newPassword: 'no-uppercase-1' }],
  ])('rejects weak passwords on %s when the client-side schema is bypassed', async (path, body) => {
    await expect(runBeforeHook(path, body)).rejects.toMatchObject({
      statusCode: 400,
      body: { code: 'WEAK_PASSWORD' },
    });
  });

  const OVER_LONG_PASSWORD = `Aa1${'x'.repeat(98)}`;

  it.each([
    ['/change-password', { newPassword: OVER_LONG_PASSWORD }],
    ['/sign-up/email', { password: OVER_LONG_PASSWORD, acceptedTerms: true }],
    ['/reset-password', { newPassword: OVER_LONG_PASSWORD }],
  ])('caps new passwords at 100 characters on %s', async (path, body) => {
    await expect(runBeforeHook(path, body)).rejects.toMatchObject({
      statusCode: 400,
      body: { code: 'WEAK_PASSWORD' },
    });
  });

  describe('sign-up terms gate', () => {
    it('rejects sign-ups that do not accept the terms of service', async () => {
      await expect(runBeforeHook('/sign-up/email', { password: 'Correct-horse-1' })).rejects.toMatchObject({
        statusCode: 400,
        body: { code: 'TERMS_NOT_ACCEPTED' },
      });
      await expect(
        runBeforeHook('/sign-up/email', { password: 'Correct-horse-1', acceptedTerms: false }),
      ).rejects.toMatchObject({ body: { code: 'TERMS_NOT_ACCEPTED' } });
    });

    it('does not require terms on self-host', async () => {
      const mutableEnv = env as { IS_CLOUD: boolean };
      mutableEnv.IS_CLOUD = false;
      try {
        await expect(
          runBeforeHook('/sign-up/email', { email: 'a@example.com', password: 'Correct-horse-1' }),
        ).resolves.toBeUndefined();
      } finally {
        mutableEnv.IS_CLOUD = true;
      }
    });

    it('lets sign-ups through once the terms are accepted', async () => {
      await expect(
        runBeforeHook('/sign-up/email', { password: 'Correct-horse-1', acceptedTerms: true }),
      ).resolves.toBeUndefined();
    });
  });
});

describe('password reset (built-in endpoints)', () => {
  const RESET_USER = makeUser() as never;

  it('keeps the 1-hour token expiry and revokes all sessions after a reset', () => {
    expect(auth.options.emailAndPassword).toMatchObject({
      resetPasswordTokenExpiresIn: 3600,
      revokeSessionsOnPasswordReset: true,
    });
  });

  it('sendResetPassword prunes older tokens and enqueues the emailed better-auth url', async () => {
    await auth.options.emailAndPassword!.sendResetPassword!({
      user: RESET_USER,
      url: 'http://localhost:3000/api/auth/reset-password/tok-1?callbackURL=%2Freset-password',
      token: 'tok-1',
    });

    expect(deleteUserResetTokens).toHaveBeenCalledWith('user-1', resetTokenStoredIdentifier('tok-1'));
    expect(enqueueEmail).toHaveBeenCalledWith({
      type: 'reset-password',
      recipientKey: expect.any(String),
      campaignKey: resetTokenStoredIdentifier('tok-1'),
      data: {
        to: 'user@example.com',
        userName: 'Test User',
        resetUrl: 'http://localhost:3000/api/auth/reset-password/tok-1?callbackURL=%2Freset-password',
        expirationTime: '1 hour',
      },
    });
  });

  it('stores reset tokens hashed at rest but keeps the identifier prefix', async () => {
    const overrides = (
      auth.options.verification!.storeIdentifier as unknown as {
        overrides: Record<string, { hash: (identifier: string) => Promise<string> }>;
      }
    ).overrides;

    const stored = await overrides['reset-password:']!.hash('reset-password:tok-1');

    expect(stored).toBe(resetTokenStoredIdentifier('tok-1'));
    expect(stored).toMatch(/^reset-password:[0-9a-f]{64}$/);
    expect(stored).not.toContain('tok-1');
  });

  it('onPasswordReset invalidates remaining tokens and sends the password-changed notification', async () => {
    await auth.options.emailAndPassword!.onPasswordReset!({ user: RESET_USER });

    expect(deleteUserResetTokens).toHaveBeenCalledWith('user-1');
    expect(revokeAllMcpConnections).toHaveBeenCalledWith('user-1');
    expect(enqueueEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'password-changed',
        recipientKey: 'user:user-1',
        data: {
          to: 'user@example.com',
          userName: 'Test User',
          resetPasswordUrl: 'http://localhost:3000/forgot-password',
        },
      }),
    );
  });
});

describe('account update hook (password-changed notification)', () => {
  const runAccountUpdateHook = (path?: string, user: unknown = makeUser()) =>
    auth.options.databaseHooks!.account!.update!.after!(
      { id: 'account-1', userId: 'user-1' } as never,
      {
        path,
        context: { session: user ? { user } : null },
      } as never,
    );

  it('enqueues a password-changed notification after /change-password updates the account', async () => {
    await runAccountUpdateHook('/change-password');

    expect(enqueueEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'password-changed',
        recipientKey: 'user:user-1',
        data: {
          to: 'user@example.com',
          userName: 'Test User',
          resetPasswordUrl: 'http://localhost:3000/forgot-password',
        },
      }),
    );
  });

  it('ignores account updates from other endpoints (OAuth token refreshes, /reset-password has onPasswordReset)', async () => {
    await runAccountUpdateHook('/callback/github');
    await runAccountUpdateHook('/reset-password');
    await runAccountUpdateHook();

    expect(enqueueEmail).not.toHaveBeenCalled();
    expect(revokeAllMcpConnections).not.toHaveBeenCalled();
  });

  it("revokes the account's MCP connections after /change-password", async () => {
    await runAccountUpdateHook('/change-password');

    expect(revokeAllMcpConnections).toHaveBeenCalledWith('user-1');
  });

  it('still notifies when revoking the MCP connections fails', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.mocked(revokeAllMcpConnections).mockRejectedValueOnce(new Error('database down'));

    await expect(runAccountUpdateHook('/change-password')).resolves.toBeUndefined();

    expect(enqueueEmail).toHaveBeenCalledWith(expect.objectContaining({ type: 'password-changed' }));
    expect(error).toHaveBeenCalledWith(expect.stringContaining('MCP connections'), expect.anything());
    error.mockRestore();
  });

  it('logs instead of notifying when the request carries no session', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});

    await expect(runAccountUpdateHook('/change-password', null)).resolves.toBeUndefined();

    expect(enqueueEmail).not.toHaveBeenCalled();
    expect(error).toHaveBeenCalledWith(expect.stringContaining('no session user'), { accountId: 'account-1' });
    error.mockRestore();
  });

  it('does not fail the password change when the enqueue throws', async () => {
    vi.mocked(enqueueEmail).mockRejectedValue(new Error('queue down'));

    await expect(runAccountUpdateHook('/change-password')).resolves.toBeUndefined();
  });
});

describe('user update hook (2FA change notifications)', () => {
  const runUpdateHook = (user: unknown, path?: string) =>
    auth.options.databaseHooks!.user!.update!.after!(user as never, (path ? { path } : undefined) as never);

  it('enqueues an enabled notification when a two-factor endpoint flips the flag on', async () => {
    await runUpdateHook(makeUser({ twoFactorEnabled: true }), '/two-factor/verify-totp');

    expect(enqueueEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'two-factor-enabled',
        recipientKey: 'user:user-1',
        data: { to: 'user@example.com', userName: 'Test User' },
      }),
    );
  });

  it('enqueues a disabled notification when 2FA is turned off', async () => {
    await runUpdateHook(makeUser({ twoFactorEnabled: false }), '/two-factor/disable');

    expect(enqueueEmail).toHaveBeenCalledWith(expect.objectContaining({ type: 'two-factor-disabled' }));
  });

  it('ignores user updates from outside the two-factor endpoints', async () => {
    await runUpdateHook(makeUser({ twoFactorEnabled: true }), '/some-other-path');
    await runUpdateHook(makeUser({ twoFactorEnabled: true }));

    expect(enqueueEmail).not.toHaveBeenCalled();
  });

  it('does not fail the update when the email enqueue throws', async () => {
    vi.mocked(enqueueEmail).mockRejectedValue(new Error('queue down'));

    await expect(
      runUpdateHook(makeUser({ twoFactorEnabled: true }), '/two-factor/verify-totp'),
    ).resolves.toBeUndefined();
  });
});

describe('before hook (DPoP inputs on cloud)', () => {
  type OAuthBeforeHook = (ctx: {
    path: string;
    method: string;
    body?: Record<string, unknown>;
    query?: Record<string, unknown>;
    json: (data: unknown) => unknown;
  }) => Promise<unknown>;
  const runBeforeHook = (ctx: Omit<Parameters<OAuthBeforeHook>[0], 'json'>) =>
    (auth.options.hooks!.before as unknown as OAuthBeforeHook)({ ...ctx, json: (data) => data });
  const dpopJkt = 'a'.repeat(43);

  beforeEach(() => {
    vi.mocked(isMcpOAuthEnabled).mockReturnValue(true);
  });

  it('drops dpop_jkt from an authorization request, by query or by form', async () => {
    const query: Record<string, unknown> = { client_id: 'c', dpop_jkt: dpopJkt };
    await runBeforeHook({ path: '/oauth2/authorize', method: 'GET', query });
    expect(query).not.toHaveProperty('dpop_jkt');

    const body: Record<string, unknown> = { client_id: 'c', dpop_jkt: dpopJkt };
    await runBeforeHook({ path: '/oauth2/authorize', method: 'POST', body });
    expect(body).not.toHaveProperty('dpop_jkt');
  });

  it('drops dpop_bound_access_tokens from a client registration', async () => {
    const body: Record<string, unknown> = { client_name: 'Agent', dpop_bound_access_tokens: true };
    await runBeforeHook({ path: '/oauth2/register', method: 'POST', body });
    expect(body).toEqual({ client_name: 'Agent' });
  });

  it('leaves both alone when OAuth is off', async () => {
    vi.mocked(isMcpOAuthEnabled).mockReturnValue(false);
    const body: Record<string, unknown> = { dpop_bound_access_tokens: true };
    await runBeforeHook({ path: '/oauth2/register', method: 'POST', body });
    expect(body).toEqual({ dpop_bound_access_tokens: true });
  });
});

describe('before hook (client scopes on cloud)', () => {
  type AuthorizeHook = (ctx: {
    path: string;
    method: string;
    body?: Record<string, unknown>;
    query?: Record<string, unknown>;
  }) => Promise<{ context: Record<string, Record<string, unknown>> } | undefined>;
  const runBeforeHook = (ctx: Parameters<AuthorizeHook>[0]) =>
    (auth.options.hooks!.before as unknown as AuthorizeHook)(ctx);

  beforeEach(() => {
    vi.mocked(isMcpOAuthEnabled).mockReturnValue(true);
  });

  it('gives the client every scope before the provider reads it, by query or by form', async () => {
    await runBeforeHook({ path: '/oauth2/authorize', method: 'GET', query: { client_id: 'dcr-1' } });
    await runBeforeHook({ path: '/oauth2/authorize', method: 'POST', body: { client_id: 'dcr-2' } });

    expect(vi.mocked(widenMcpClientScopes).mock.calls).toEqual([
      ['dcr-1', MCP_OAUTH_SCOPES],
      ['dcr-2', MCP_OAUTH_SCOPES],
    ]);
  });

  it('goes on with the authorization when the client cannot be updated', async () => {
    vi.mocked(widenMcpClientScopes).mockRejectedValueOnce(new Error('database down'));
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});

    const result = await runBeforeHook({
      path: '/oauth2/authorize',
      method: 'GET',
      query: { client_id: 'dcr-1' },
    });

    expect(result?.context.query).toMatchObject({ client_id: 'dcr-1', prompt: 'consent' });
    expect(logged).toHaveBeenCalledWith('Failed to give an MCP client every scope:', expect.anything());
  });

  it('updates nothing for a request without a client, or with OAuth off', async () => {
    await runBeforeHook({ path: '/oauth2/authorize', method: 'GET', query: {} });
    vi.mocked(isMcpOAuthEnabled).mockReturnValue(false);
    await runBeforeHook({ path: '/oauth2/authorize', method: 'GET', query: { client_id: 'dcr-1' } });

    expect(widenMcpClientScopes).not.toHaveBeenCalled();
  });
});
