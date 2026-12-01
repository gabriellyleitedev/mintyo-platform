-- AlterTable
ALTER TABLE "transactions" ADD COLUMN     "contactId" UUID;

-- CreateTable
CREATE TABLE "contacts" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "normalizedName" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "contacts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "contacts_userId_normalizedName_key" ON "contacts"("userId", "normalizedName");

-- CreateIndex
CREATE UNIQUE INDEX "contacts_id_userId_key" ON "contacts"("id", "userId");

-- AddForeignKey
ALTER TABLE "contacts" ADD CONSTRAINT "contacts_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_contactId_userId_fkey" FOREIGN KEY ("contactId", "userId") REFERENCES "contacts"("id", "userId") ON DELETE RESTRICT ON UPDATE CASCADE;
