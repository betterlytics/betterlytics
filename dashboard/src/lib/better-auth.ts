import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { jwt, twoFactor } from 'better-auth/plugins';
import { mcp } from '@better-auth/mcp';
import { cimd } from '@better-auth/cimd';
import { fetchClientMetadataResource } from '@better-auth/cimd/node';
import { APIError, createAuthMiddleware, getSessionFromCtx, isAPIError } from 'better-auth/api';
import { nextCookies } from 'better-auth/next-js';
import { authPrisma } from '@/lib/better-auth-prisma';
import { hashPassword, verifyPasswordHash } from '@/lib/password';
import { env } from '@/lib/env';
import { SESSION_MAX_AGE_SECONDS, SESSION_UPDATE_AGE_SECONDS } from '@/services/session.service';
import { createDefaultUserSettings, getUserSettings } from '@/services/account/userSettings.service';
import { createFreeSubscriptionForUser } from '@/services/billing/subscription.service';
import { sendVerificationEmail, VERIFICATION_LINK_EXPIRY_SECONDS } from '@/services/account/verification.service';
import { sendTwoFactorChangedNotification } from '@/services/auth/twoFactorNotification.service';
import { revokeAllMcpConnections } from '@/services/auth/mcpConnections.service';
import { setLocaleCookie } from '@/constants/cookies';
import { getSignupAllowance } from '@/services/auth/signupGate.service';
import {
  findUserById,
  findUserByEmail,
  findCredentialAccount,
  touchUserLastActive,
} from '@/repositories/postgres/user.repository';
import { ACCOUNT_DISABLED_ERROR_CODE } from '@/lib/auth/auth-error';
import { PasswordSchema } from '@/entities/auth/password.entities';
import { MAX_EMAIL_LENGTH } from '@/entities/auth/user.entities';
import { SIGNUP_DISABLED_MESSAGE, VERIFICATION_EMAIL_THROTTLED } from '@/constants/auth';
import { CURRENT_TERMS_VERSION } from '@/constants/legal';
import { SUPPORTED_LANGUAGES, type SupportedLanguages } from '@/constants/i18n';
import {
  RESET_TOKEN_EXPIRY_SECONDS,
  resetTokenStoredIdentifier,
  sendPasswordChangedNotification,
  sendResetPasswordEmail,
} from '@/services/auth/passwordReset.service';
import {
  RESET_TOKEN_PREFIX,
  deleteUserResetTokens,
  findResetTokenUserId,
} from '@/repositories/postgres/resetToken.repository';
import { widenMcpClientScopes } from '@/repositories/postgres/mcpGrant.repository';
import { isMcpOAuthEnabled, MCP_CONSENT_PATH, MCP_RESOURCE } from '@/mcp/auth/oauth';
import { MCP_OAUTH_SCOPES, MCP_READ_SCOPE, OFFLINE_ACCESS_SCOPE } from '@/mcp/auth/scopes';
import { acceptMcpRedirectUri } from '@/mcp/auth/redirect-uri';
import { withMcpAuthorizationDefaults } from '@/mcp/auth/authorize-request';
import { withoutDpopClientMetadata, withoutDpopInput } from '@/mcp/auth/dpop';

// better-auth only enforces password length; these body fields get our full policy.
const PASSWORD_POLICY_FIELDS: Record<string, string> = {
  '/change-password': 'newPassword',
  '/reset-password': 'newPassword',
  '/sign-up/email': 'password',
};

// better-auth's /verify-email redirects here with ?verified=1 on success, &error=<code> on failure
const VERIFY_EMAIL_CALLBACK_URL = '/verify-email?verified=1';

// A session created this soon after the user row is their first sign-in; skip the
// locale sync there so default settings don't overwrite the locale they signed up in.
const FIRST_SIGN_IN_WINDOW_MS = 60_000;

async function recordUserActivity(userId: string): Promise<void> {
  try {
    await touchUserLastActive(userId);
  } catch (error) {
    console.error('Failed to record user activity:', { userId, error });
  }
}

function signupLanguage(body: unknown): SupportedLanguages | undefined {
  const language = (body as { language?: unknown } | undefined)?.language;
  return SUPPORTED_LANGUAGES.includes(language as SupportedLanguages)
    ? (language as SupportedLanguages)
    : undefined;
}

// The OAuth authorization server MCP clients connect through: discovery, registration (CIMD, or open DCR behind
// the library's per-IP rate limit), sign-in, consent and JWT access tokens bound to the MCP endpoint.
function mcpOAuthPlugins() {
  return [
    // The OAuth provider signs access tokens with it; the session JWT it would also hand out isn't used
    jwt({ disableSettingJwtHeader: true }),
    mcp({
      resource: MCP_RESOURCE,
      loginPage: '/signin',
      consentPage: MCP_CONSENT_PATH,
      scopes: MCP_OAUTH_SCOPES,
      // Spec-following clients ask for every advertised scope on first connect, so only reading is advertised. Write
      // scopes are ticked on the consent page or asked for by a client stepping up after a 403.
      advertisedMetadata: { scopes_supported: [MCP_READ_SCOPE, OFFLINE_ACCESS_SCOPE] },
      grantTypes: ['authorization_code', 'refresh_token'],
      allowDynamicClientRegistration: true,
      allowUnauthenticatedClientRegistration: true,
      // Cursor and Claude Code register loopback redirects without saying they are native apps
      clientRegistrationDefaultApplicationType: 'infer',
      validateRedirectUri: acceptMcpRedirectUri,
      // Clients come only from DCR and CIMD: nobody manages clients or resources through the API
      clientPrivileges: () => false,
      resourcePrivileges: () => false,
    }),
    cimd({
      fetchClientMetadataResource: withoutDpopClientMetadata(fetchClientMetadataResource),
      metadataProfile: 'mcp-2026-07-28',
    }),
  ];
}

export const auth = betterAuth({
  appName: 'Betterlytics',
  baseURL: env.AUTH_URL,
  secret: env.AUTH_SECRET,
  // OAuth failures that carry no errorCallbackURL of their own (a lost state cookie) land on sign-in, which says what
  // went wrong, rather than better-auth's unbranded error page
  onAPIError: { errorURL: '/signin' },
  // the JWT plugin's session token endpoint; OAuth clients use /oauth2/token
  disabledPaths: isMcpOAuthEnabled() ? ['/token'] : [],
  database: prismaAdapter(authPrisma, { provider: 'postgresql', transaction: true }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    // Well above the 100-character policy the before hook puts on new passwords: older flows stored longer ones
    // (up to 128 characters, admin passwords from env with no cap), and 1.7 checks this on sign-in too
    maxPasswordLength: 1024,
    password: {
      hash: (password) => hashPassword(password),
      verify: ({ hash, password }) => verifyPasswordHash(password, hash),
    },
    resetPasswordTokenExpiresIn: RESET_TOKEN_EXPIRY_SECONDS,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: ({ user, url, token }) =>
      sendResetPasswordEmail({ ...user, name: user.name ?? null }, url, token),
    onPasswordReset: async ({ user }) => {
      try {
        await deleteUserResetTokens(user.id);
      } catch (error) {
        console.error('Failed to prune reset tokens after password reset:', { userId: user.id, error });
      }
      await revokeMcpConnectionsAfterPasswordEvent(user.id);
      await sendPasswordChangedNotification(user.id, user.email, user.name ?? null);
    },
  },
  emailVerification: {
    sendVerificationEmail: ({ user, url }) => {
      // OAuth sign-ups inherit the OAuth callbackURL (e.g. /dashboards), which would swallow the result
      const link = new URL(url);
      link.searchParams.set('callbackURL', VERIFY_EMAIL_CALLBACK_URL);
      return sendVerificationEmail({ ...user, name: user.name ?? null }, link.toString());
    },
    sendOnSignUp: true,
    expiresIn: VERIFICATION_LINK_EXPIRY_SECONDS,
  },
  verification: {
    storeIdentifier: {
      default: 'plain',
      overrides: {
        [RESET_TOKEN_PREFIX]: {
          hash: async (identifier: string) =>
            resetTokenStoredIdentifier(identifier.slice(RESET_TOKEN_PREFIX.length)),
        },
      },
    },
  },
  socialProviders: {
    ...(env.GITHUB_ID && env.GITHUB_SECRET
      ? {
          github: {
            clientId: env.GITHUB_ID,
            clientSecret: env.GITHUB_SECRET,
          },
        }
      : {}),
    ...(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
      ? {
          google: {
            clientId: env.GOOGLE_CLIENT_ID,
            clientSecret: env.GOOGLE_CLIENT_SECRET,
          },
        }
      : {}),
  },
  session: {
    expiresIn: SESSION_MAX_AGE_SECONDS,
    updateAge: SESSION_UPDATE_AGE_SECONDS,
  },
  advanced: { ipAddress: { trustedProxies: env.AUTH_TRUSTED_PROXIES } },
  user: {
    additionalFields: {
      role: { type: 'string', required: false, input: false },
      emailVerifiedAt: { type: 'date', required: false, input: false },
      onboardingCompletedAt: { type: 'date', required: false, input: false },
      termsAcceptedAt: { type: 'date', required: false, input: false },
      termsAcceptedVersion: { type: 'number', required: false, input: false },
      changelogVersionSeen: { type: 'string', required: false, input: false },
      githubStarPromptState: { type: 'string', required: false, input: false },
      disabledAt: { type: 'date', required: false, input: false },
    },
  },
  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      // Account mutations run through our server actions
      if (ctx.path === '/update-user') {
        throw new APIError('NOT_FOUND');
      }

      if (ctx.path === '/oauth2/authorize' && isMcpOAuthEnabled()) {
        const params = ctx.method === 'POST' ? ctx.body : ctx.query;
        withoutDpopInput(params, 'dpop_jkt');
        await giveMcpClientEveryScope(params?.client_id);
        if (ctx.method === 'POST') {
          return { context: { body: withMcpAuthorizationDefaults(ctx.body ?? {}) } };
        }
        return { context: { query: withMcpAuthorizationDefaults(ctx.query ?? {}) } };
      }

      if (ctx.path === '/oauth2/register' && isMcpOAuthEnabled()) {
        withoutDpopInput(ctx.body, 'dpop_bound_access_tokens');
      }

      // OAuth-only and disabled accounts get no reset token; the response must match the unknown-email case
      if (ctx.path === '/request-password-reset' && typeof ctx.body?.email === 'string') {
        const user = await findUserByEmail(ctx.body.email);
        if (user && (user.disabledAt || !(await findCredentialAccount(user.id)))) {
          return ctx.json({
            status: true,
            message: 'If this email exists in our system, check your email for the reset link',
          });
        }
      }

      // Defence in depth: redeeming a reset for an OAuth-only account would attach a password login to it,
      // and a disabled account must not regain access through a link issued before it was disabled
      if (ctx.path === '/reset-password') {
        const token = ctx.body?.token ?? ctx.query?.token;
        if (typeof token === 'string' && token) {
          const userId = await findResetTokenUserId(resetTokenStoredIdentifier(token));
          if (userId && ((await findUserById(userId))?.disabledAt || !(await findCredentialAccount(userId)))) {
            throw new APIError('BAD_REQUEST', { message: 'Invalid token', code: 'INVALID_TOKEN' });
          }
        }
      }

      if (ctx.path === '/sign-up/email' && String(ctx.body?.email ?? '').length > MAX_EMAIL_LENGTH) {
        throw new APIError('BAD_REQUEST', {
          message: 'Email address is too long',
          code: 'EMAIL_TOO_LONG',
        });
      }

      // Before better-auth's email lookup, so a closed instance can't leak USER_ALREADY_EXISTS
      if (ctx.path === '/sign-up/email') {
        const allowed = await getSignupAllowance({
          email: String(ctx.body?.email ?? ''),
          inviteToken: typeof ctx.body?.invite === 'string' ? ctx.body.invite : undefined,
        });
        if (!allowed) {
          throw new APIError('FORBIDDEN', {
            message: SIGNUP_DISABLED_MESSAGE,
            code: 'SIGNUP_DISABLED',
          });
        }
      }

      if (env.IS_CLOUD && ctx.path === '/sign-up/email' && ctx.body?.acceptedTerms !== true) {
        throw new APIError('BAD_REQUEST', {
          message: 'Terms of service must be accepted',
          code: 'TERMS_NOT_ACCEPTED',
        });
      }

      const passwordField = PASSWORD_POLICY_FIELDS[ctx.path];
      if (passwordField) {
        const strength = PasswordSchema.safeParse(ctx.body?.[passwordField]);
        if (!strength.success) {
          throw new APIError('BAD_REQUEST', {
            message: strength.error.issues[0]?.message ?? 'Password does not meet the requirements',
            code: 'WEAK_PASSWORD',
          });
        }
      }

      if (ctx.path === '/change-password') {
        return { context: { body: { ...ctx.body, revokeOtherSessions: true } } };
      }
    }),
    after: createAuthMiddleware(async (ctx) => {
      // Signed out, a throttled resend must read like any other answer: only an unverified account can be throttled,
      // so a 429 would say the address has one. Nothing more is sent either way; signed in, the throttle still shows,
      // as the account's own banner counts on it.
      const returned = ctx.context.returned;
      if (
        ctx.path === '/send-verification-email' &&
        isAPIError(returned) &&
        returned.body?.code === VERIFICATION_EMAIL_THROTTLED &&
        !(await getSessionFromCtx(ctx))
      ) {
        // a whole Response: better-auth would keep the replaced error's 429 status for a plain body
        return Response.json({ status: true });
      }
    }),
  },
  databaseHooks: {
    user: {
      create: {
        before: async (user, ctx) => {
          // Replaces the static disableSignUp so invites and the first account can still sign up
          const invite = (ctx?.body as { invite?: unknown } | undefined)?.invite;
          const allowed = await getSignupAllowance({
            email: user.email,
            inviteToken: typeof invite === 'string' ? invite : undefined,
            emailVerified: user.emailVerified === true,
          });
          if (!allowed) {
            throw new APIError('FORBIDDEN', {
              message: SIGNUP_DISABLED_MESSAGE,
              code: 'SIGNUP_DISABLED',
            });
          }

          const extra: Record<string, unknown> = {};
          if (allowed === 'first_user') {
            extra.role = 'admin';
          }
          if (user.emailVerified) {
            extra.emailVerifiedAt = new Date();
          }
          if (ctx?.path === '/sign-up/email') {
            extra.name = user.name?.trim() || null;
          }
          if ((ctx?.body as { acceptedTerms?: unknown } | undefined)?.acceptedTerms === true) {
            extra.termsAcceptedAt = new Date();
            extra.termsAcceptedVersion = CURRENT_TERMS_VERSION;
          }
          return { data: { ...user, ...extra, createdAt: new Date(), updatedAt: new Date() } };
        },
        after: async (user, ctx) => {
          if (!(await findUserById(user.id))) {
            console.warn('Skipped onboarding side effects: user row was rolled back', { userId: user.id });
            return;
          }

          try {
            await createFreeSubscriptionForUser(user.id);
          } catch (error) {
            console.error('Failed to create initial subscription for new user:', error);
          }

          try {
            const language = ctx?.path === '/sign-up/email' ? signupLanguage(ctx.body) : undefined;
            await createDefaultUserSettings(user.id, language);
          } catch (error) {
            console.error('Failed to create initial user settings for new user:', error);
          }
        },
      },
      update: {
        before: async (user) => {
          if (user.emailVerified === true) {
            return { data: { ...user, emailVerifiedAt: new Date() } };
          }
        },
        after: async (user, ctx) => {
          if (ctx?.path?.startsWith('/two-factor/') && user.email) {
            const enabled = Boolean((user as { twoFactorEnabled?: boolean }).twoFactorEnabled);
            await sendTwoFactorChangedNotification(
              { id: user.id, email: user.email, name: user.name ?? null },
              enabled,
            );
          }
        },
      },
    },
    account: {
      update: {
        after: async (account, ctx) => {
          if (ctx?.path === '/change-password') {
            await revokeMcpConnectionsAfterPasswordEvent(account.userId);
            const user = ctx.context.session?.user;
            if (user) {
              await sendPasswordChangedNotification(user.id, user.email, user.name ?? null);
            } else {
              console.error('Skipped password-changed notification: no session user', {
                accountId: account.id,
              });
            }
          }
        },
      },
    },
    session: {
      create: {
        // Every sign-in path (password, OAuth, 2FA, email verification) creates its session here
        before: async (session) => {
          const user = await findUserById(session.userId);
          if (user?.disabledAt) {
            throw new APIError('FORBIDDEN', {
              message: 'This account has been disabled',
              code: ACCOUNT_DISABLED_ERROR_CODE,
            });
          }
        },
        after: async (session) => {
          await recordUserActivity(session.userId);

          try {
            const user = await findUserById(session.userId);
            if (!user?.createdAt) return;
            if (Date.now() - user.createdAt.getTime() < FIRST_SIGN_IN_WINDOW_MS) return;

            const settings = await getUserSettings(session.userId);
            if (settings.language) {
              await setLocaleCookie(settings.language);
            }
          } catch (error) {
            console.error('Failed to sync locale cookie on sign-in:', error);
          }
        },
      },
      // Sessions refresh at most once per updateAge, which bounds these writes to one a day per session
      update: {
        after: async (session) => {
          await recordUserActivity(session.userId);
        },
      },
    },
  },
  plugins: [
    twoFactor({ issuer: 'Betterlytics' }),
    ...(isMcpOAuthEnabled() ? mcpOAuthPlugins() : []),
    nextCookies(),
  ],
});

// The authorize request asks for every scope, which a DCR client registered before one of them existed was never
// given, as after a rollback. better-auth reads the client after this hook, so the request then passes. A CIMD
// client's row follows its metadata document instead.
async function giveMcpClientEveryScope(clientId: unknown) {
  if (typeof clientId !== 'string') return;
  try {
    await widenMcpClientScopes(clientId, MCP_OAUTH_SCOPES);
  } catch (error) {
    console.error('Failed to give an MCP client every scope:', { clientId, error });
  }
}

// Like the sessions revoked next to it: an agent connected by whoever knew the old password has to connect again
async function revokeMcpConnectionsAfterPasswordEvent(userId: string) {
  try {
    await revokeAllMcpConnections(userId);
  } catch (error) {
    console.error('Failed to revoke MCP connections after a password change:', { userId, error });
  }
}

export function getEnabledOAuthProviders(): { google: boolean; github: boolean } {
  return {
    google: Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET),
    github: Boolean(env.GITHUB_ID && env.GITHUB_SECRET),
  };
}
