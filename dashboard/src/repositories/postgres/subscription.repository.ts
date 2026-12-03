import prisma from '@/lib/postgres';
import {
  Subscription,
  SubscriptionSchema,
  SubscriptionWithOwnedSites,
  SubscriptionWithOwnedSitesSchema,
  SubscriptionEndingSoonCandidate,
  SubscriptionEndingSoonCandidateSchema,
  SubscriptionRenewingSoon,
  SubscriptionRenewingSoonSchema,
  UpsertSubscriptionData,
  UpsertSubscriptionSchema,
  buildFreeSubscription,
} from '@/entities/billing/billing.entities';
import { addMonths, startOfDay } from 'date-fns';
import type { z } from 'zod';

/** Batch reads skip a malformed row instead of failing every account's scan. */
function parseEachRow<T>(
  schema: z.ZodType<T, z.ZodTypeDef, unknown>,
  rows: { userId: string }[],
  context: string,
): T[] {
  return rows.flatMap((row) => {
    const parsed = schema.safeParse(row);
    if (parsed.success) return [parsed.data];
    console.error(
      `${context}: skipped subscription of user ${row.userId}`,
      parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
    );
    return [];
  });
}

export async function findActiveSubscriptionsWithOwnedSites(): Promise<SubscriptionWithOwnedSites[]> {
  const subs = await prisma.subscription.findMany({
    where: {
      status: { in: ['active', 'past_due'] },
      user: { deletedAt: null },
    },
    select: {
      userId: true,
      planId: true,
      eventLimit: true,
      billingInterval: true,
      currentPeriodStart: true,
      currentPeriodEnd: true,
      paymentSubscriptionId: true,
      user: {
        select: {
          email: true,
          name: true,
          dashboardAccess: {
            where: { role: 'owner', deletedAt: null },
            select: { dashboard: { select: { siteId: true } } },
          },
        },
      },
    },
  });

  return parseEachRow(
    SubscriptionWithOwnedSitesSchema,
    subs.map((s) => ({
      userId: s.userId,
      userEmail: s.user.email,
      userName: s.user.name,
      planId: s.planId,
      eventLimit: s.eventLimit,
      billingInterval: s.billingInterval,
      currentPeriodStart: s.currentPeriodStart,
      currentPeriodEnd: s.currentPeriodEnd,
      paymentSubscriptionId: s.paymentSubscriptionId,
      siteIds: s.user.dashboardAccess.map((ud) => ud.dashboard.siteId),
    })),
    'findActiveSubscriptionsWithOwnedSites',
  );
}

export async function updateSubscriptionPeriod(
  userId: string,
  currentPeriodStart: Date,
  currentPeriodEnd: Date,
): Promise<{ currentPeriodStart: Date; currentPeriodEnd: Date }> {
  return prisma.subscription.update({
    where: { userId },
    data: { currentPeriodStart, currentPeriodEnd },
    select: { currentPeriodStart: true, currentPeriodEnd: true },
  });
}

export async function getUserSubscription(userId: string): Promise<Subscription | null> {
  try {
    const freeSubscription = buildFreeSubscription();

    const subscription = await prisma.subscription.upsert({
      where: { userId },
      create: {
        user: { connect: { id: userId } },
        ...freeSubscription,
      },
      update: {},
    });

    const isFreeTier = !subscription.paymentSubscriptionId;
    const isPeriodExpired = subscription.currentPeriodEnd < new Date();

    if (isFreeTier && isPeriodExpired) {
      let newStart = startOfDay(subscription.currentPeriodEnd);
      let newEnd = addMonths(newStart, 1);
      const now = new Date();
      while (newEnd < now) {
        newStart = newEnd;
        newEnd = addMonths(newStart, 1);
      }
      const updated = await prisma.subscription.update({
        where: { userId },
        data: {
          currentPeriodStart: newStart,
          currentPeriodEnd: newEnd,
        },
      });
      return SubscriptionSchema.parse(updated);
    }

    return SubscriptionSchema.parse(subscription);
  } catch (error) {
    console.error('Failed to get user subscription:', error);
    return null;
  }
}

export async function upsertSubscription(data: UpsertSubscriptionData): Promise<Subscription> {
  const validatedData = UpsertSubscriptionSchema.parse(data);

  const { userId, ...subscriptionData } = validatedData;

  const subscription = await prisma.subscription.upsert({
    where: { userId },
    create: {
      user: { connect: { id: userId } },
      ...subscriptionData,
    },
    update: {
      ...subscriptionData,
    },
  });

  return SubscriptionSchema.parse(subscription);
}

export async function setSubscriptionPaymentCustomerId(userId: string, paymentCustomerId: string): Promise<void> {
  await prisma.subscription.upsert({
    where: { userId },
    create: {
      user: { connect: { id: userId } },
      ...buildFreeSubscription(),
      paymentCustomerId,
    },
    update: { paymentCustomerId },
  });
}

export async function updateSubscriptionStatus(
  userId: string,
  status: string,
  cancelAtPeriodEnd?: boolean,
): Promise<Subscription | null> {
  try {
    const subscription = await prisma.subscription.update({
      where: { userId },
      data: {
        status,
        ...(cancelAtPeriodEnd !== undefined && { cancelAtPeriodEnd }),
      },
    });

    return SubscriptionSchema.parse(subscription);
  } catch (error) {
    console.error('Failed to update subscription status:', error);
    return null;
  }
}

export async function findSubscriptionsEndingSoon(endingBefore: Date): Promise<SubscriptionEndingSoonCandidate[]> {
  try {
    const subs = await prisma.subscription.findMany({
      where: {
        cancelAtPeriodEnd: true,
        status: 'active',
        price: { gt: 0 },
        currentPeriodEnd: { lte: endingBefore, gte: new Date() },
        user: { deletedAt: null },
      },
      select: {
        userId: true,
        planId: true,
        currentPeriodEnd: true,
        user: { select: { email: true, name: true } },
      },
    });

    return parseEachRow(
      SubscriptionEndingSoonCandidateSchema,
      subs.map((s) => ({
        userId: s.userId,
        userEmail: s.user.email,
        userName: s.user.name,
        planId: s.planId,
        currentPeriodEnd: s.currentPeriodEnd,
      })),
      'findSubscriptionsEndingSoon',
    );
  } catch (error) {
    console.error('Failed to find subscriptions ending soon:', error);
    throw new Error('Failed to find subscriptions ending soon');
  }
}

export async function findYearlySubscriptionsRenewingSoon(
  from: Date,
  until: Date,
): Promise<SubscriptionRenewingSoon[]> {
  try {
    const subs = await prisma.subscription.findMany({
      where: {
        billingInterval: 'year',
        status: 'active',
        cancelAtPeriodEnd: false,
        price: { gt: 0 },
        currentPeriodEnd: { gte: from, lte: until },
        user: { deletedAt: null },
      },
      select: {
        userId: true,
        planId: true,
        price: true,
        currency: true,
        currentPeriodEnd: true,
        discountPercentOff: true,
        discountEndsAt: true,
        user: { select: { email: true, name: true } },
      },
    });

    return parseEachRow(
      SubscriptionRenewingSoonSchema,
      subs.map((s) => ({
        userId: s.userId,
        userEmail: s.user.email,
        userName: s.user.name,
        planId: s.planId,
        price: s.price,
        currency: s.currency,
        currentPeriodEnd: s.currentPeriodEnd,
        discountPercentOff: s.discountPercentOff,
        discountEndsAt: s.discountEndsAt,
      })),
      'findYearlySubscriptionsRenewingSoon',
    );
  } catch (error) {
    console.error('Failed to find yearly subscriptions renewing soon:', error);
    throw new Error('Failed to find yearly subscriptions renewing soon');
  }
}

export async function getSubscriptionByPaymentId(paymentSubscriptionId: string): Promise<Subscription | null> {
  try {
    const subscription = await prisma.subscription.findFirst({
      where: { paymentSubscriptionId },
    });

    return subscription ? SubscriptionSchema.parse(subscription) : null;
  } catch (error) {
    console.error('Failed to get subscription by payment ID:', error);
    return null;
  }
}
