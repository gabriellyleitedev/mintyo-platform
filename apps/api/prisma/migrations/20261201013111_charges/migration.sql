-- AlterTable
ALTER TABLE "transactions" ADD COLUMN     "completedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "charges" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "transactionId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "charges_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "charges_userId_transactionId_idx" ON "charges"("userId", "transactionId");

-- CreateIndex
CREATE UNIQUE INDEX "transactions_id_userId_key" ON "transactions"("id", "userId");

-- AddForeignKey
ALTER TABLE "charges" ADD CONSTRAINT "charges_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "charges" ADD CONSTRAINT "charges_transactionId_userId_fkey" FOREIGN KEY ("transactionId", "userId") REFERENCES "transactions"("id", "userId") ON DELETE CASCADE ON UPDATE CASCADE;

