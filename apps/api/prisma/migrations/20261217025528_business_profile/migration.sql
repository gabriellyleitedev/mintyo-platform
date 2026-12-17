-- CreateEnum
CREATE TYPE "BusinessSize" AS ENUM ('MEI', 'ME', 'EPP', 'OTHER');

-- CreateEnum
CREATE TYPE "Audience" AS ENUM ('PEOPLE', 'COMPANIES', 'BOTH');

-- AlterTable
ALTER TABLE "user_settings" ADD COLUMN     "audience" "Audience",
ADD COLUMN     "businessSize" "BusinessSize",
ADD COLUMN     "businessType" VARCHAR(60),
ADD COLUMN     "city" VARCHAR(60);
