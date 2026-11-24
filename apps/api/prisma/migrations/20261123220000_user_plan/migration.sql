-- CreateEnum
CREATE TYPE "Plan" AS ENUM ('SEED', 'SPROUT', 'TREE');

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "plan" "Plan";
