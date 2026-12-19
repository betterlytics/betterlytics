-- CreateTable
CREATE TABLE "DashboardApiKey" (
    "id" TEXT NOT NULL,
    "dashboardId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "lastFour" TEXT NOT NULL,
    "createdBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastUsedAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),

    CONSTRAINT "DashboardApiKey_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "DashboardApiKey_tokenHash_key" ON "DashboardApiKey"("tokenHash");

-- CreateIndex
CREATE INDEX "DashboardApiKey_dashboardId_idx" ON "DashboardApiKey"("dashboardId");

-- AddForeignKey
ALTER TABLE "DashboardApiKey" ADD CONSTRAINT "DashboardApiKey_dashboardId_fkey" FOREIGN KEY ("dashboardId") REFERENCES "Dashboard"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DashboardApiKey" ADD CONSTRAINT "DashboardApiKey_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
