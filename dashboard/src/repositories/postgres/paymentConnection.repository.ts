import prisma from '@/lib/postgres';
import type { Prisma } from '@prisma/client';
import {
  PaymentConnectionCreateSchema,
  PaymentConnectionSchema,
  PaymentConnectionUpdateSchema,
  PaymentConnectionWithSiteSchema,
  PaymentScopeSchema,
  type PaymentConnection,
  type PaymentConnectionCreate,
  type PaymentConnectionUpdate,
  type PaymentConnectionWithSite,
  type PaymentScope,
} from '@/entities/payments/paymentConnection.entities';

const withSite = {
  dashboard: { select: { siteId: true, domain: true, settings: { select: { revenueCurrency: true } } } },
} satisfies Prisma.PaymentConnectionInclude;

type RowWithSite = Prisma.PaymentConnectionGetPayload<{ include: typeof withSite }>;

function toConnectionWithSite({ dashboard, ...connection }: RowWithSite): PaymentConnectionWithSite {
  return PaymentConnectionWithSiteSchema.parse({
    ...connection,
    siteId: dashboard.siteId,
    domain: dashboard.domain,
    revenueCurrency: dashboard.settings?.revenueCurrency ?? null,
  });
}

export async function findPaymentConnections(dashboardId: string): Promise<PaymentConnection[]> {
  try {
    const rows = await prisma.paymentConnection.findMany({
      where: { dashboardId },
      orderBy: { createdAt: 'asc' },
    });
    return PaymentConnectionSchema.array().parse(rows);
  } catch (error) {
    console.error('Error finding payment connections:', error);
    throw new Error('Failed to find payment connections');
  }
}

/** The connections of a dashboard without their keys, for reports. */
export async function findPaymentScopes(dashboardId: string): Promise<PaymentScope[]> {
  try {
    const rows = await prisma.paymentConnection.findMany({
      where: { dashboardId },
      select: { id: true, mode: true, productIds: true, status: true, importedUntil: true, updatedAt: true },
    });
    return PaymentScopeSchema.array().parse(rows);
  } catch (error) {
    console.error('Error finding payment scopes:', error);
    throw new Error('Failed to find payment scopes');
  }
}

export async function findPaymentConnection(
  dashboardId: string,
  connectionId: string,
): Promise<PaymentConnection | null> {
  try {
    const row = await prisma.paymentConnection.findFirst({ where: { id: connectionId, dashboardId } });
    return row && PaymentConnectionSchema.parse(row);
  } catch (error) {
    console.error('Error finding payment connection:', error);
    throw new Error('Failed to find payment connection');
  }
}

export async function findPaymentConnectionForImport(
  connectionId: string,
): Promise<PaymentConnectionWithSite | null> {
  try {
    const row = await prisma.paymentConnection.findFirst({
      where: { id: connectionId, dashboard: { deletedAt: null } },
      include: withSite,
    });
    return row && toConnectionWithSite(row);
  } catch (error) {
    console.error('Error finding payment connection for import:', error);
    throw new Error('Failed to find payment connection for import');
  }
}

export async function findAllPaymentConnections(): Promise<PaymentConnectionWithSite[]> {
  try {
    const rows = await prisma.paymentConnection.findMany({
      where: { dashboard: { deletedAt: null } },
      include: withSite,
    });
    return rows.map(toConnectionWithSite);
  } catch (error) {
    console.error('Error finding all payment connections:', error);
    throw new Error('Failed to find all payment connections');
  }
}

export async function createPaymentConnection(data: PaymentConnectionCreate): Promise<PaymentConnection> {
  try {
    const row = await prisma.paymentConnection.create({ data: PaymentConnectionCreateSchema.parse(data) });
    return PaymentConnectionSchema.parse(row);
  } catch (error) {
    console.error('Error creating payment connection:', error);
    throw new Error('Failed to create payment connection');
  }
}

/**
 * False when the connection is gone. An import can outlive its connection, so that is no error there.
 */
export async function updatePaymentConnection(
  connectionId: string,
  update: PaymentConnectionUpdate,
): Promise<boolean> {
  try {
    const { count } = await prisma.paymentConnection.updateMany({
      where: { id: connectionId },
      data: PaymentConnectionUpdateSchema.parse(update),
    });
    return count > 0;
  } catch (error) {
    console.error('Error updating payment connection:', error);
    throw new Error('Failed to update payment connection');
  }
}

export async function deletePaymentConnection(dashboardId: string, connectionId: string): Promise<void> {
  try {
    await prisma.paymentConnection.deleteMany({ where: { id: connectionId, dashboardId } });
  } catch (error) {
    console.error('Error deleting payment connection:', error);
    throw new Error('Failed to delete payment connection');
  }
}
