-- AlterTable
ALTER TABLE "transactions" ADD COLUMN     "externalId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "transactions_userId_accountId_externalId_key" ON "transactions"("userId", "accountId", "externalId");

