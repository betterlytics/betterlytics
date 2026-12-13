-- Prisma generates DROP + ADD for a renamed field, which would erase every subscription's price
CREATE TYPE "BillingInterval" AS ENUM ('month', 'year');
ALTER TABLE "Subscription" RENAME COLUMN "pricePerMonth" TO "price";
ALTER TABLE "Subscription" ADD COLUMN "billingInterval" "BillingInterval" NOT NULL DEFAULT 'month';
