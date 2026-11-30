-- CreateEnum
CREATE TYPE "TransactionOrigin" AS ENUM ('MANUAL', 'ASSISTANT');

-- AlterTable
ALTER TABLE "transactions" ADD COLUMN     "origin" "TransactionOrigin" NOT NULL DEFAULT 'MANUAL';
