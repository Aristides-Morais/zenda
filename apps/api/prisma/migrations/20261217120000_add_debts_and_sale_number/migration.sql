ALTER TABLE "businesses" ADD COLUMN IF NOT EXISTS "saleCounter" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "sales" ADD COLUMN IF NOT EXISTS "number" INTEGER;
ALTER TABLE "sales" ADD COLUMN IF NOT EXISTS "paymentMethod" TEXT;
ALTER TABLE "sales" ADD COLUMN IF NOT EXISTS "amountPaid" DECIMAL(12,2);
ALTER TABLE "sale_items" ADD COLUMN IF NOT EXISTS "unitCost" DECIMAL(12,2);

CREATE TABLE IF NOT EXISTS "payments" (
  "id" TEXT NOT NULL,
  "businessId" TEXT NOT NULL,
  "customerId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "amount" DECIMAL(12,2) NOT NULL,
  "method" TEXT NOT NULL,
  "note" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "payments_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "payments_businessId_customerId_idx" ON "payments"("businessId", "customerId");

ALTER TABLE "payments" ADD CONSTRAINT "payments_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "businesses"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "payments" ADD CONSTRAINT "payments_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "customers"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "payments" ADD CONSTRAINT "payments_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
