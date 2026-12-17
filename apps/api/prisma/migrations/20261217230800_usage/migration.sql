-- CreateEnum
CREATE TYPE "Usage" AS ENUM ('BUSINESS', 'PERSONAL');

-- AlterTable
ALTER TABLE "user_settings" ADD COLUMN     "usage" "Usage" NOT NULL DEFAULT 'BUSINESS';
