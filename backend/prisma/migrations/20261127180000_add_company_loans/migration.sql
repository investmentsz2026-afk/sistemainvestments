-- CreateTable
CREATE TABLE IF NOT EXISTS "company_loans" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "entity_name" TEXT NOT NULL,
    "total_amount" DOUBLE PRECISION NOT NULL,
    "interest_rate" DOUBLE PRECISION DEFAULT 0,
    "total_to_pay" DOUBLE PRECISION NOT NULL,
    "paid_amount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "remaining_amount" DOUBLE PRECISION NOT NULL,
    "installments_count" INTEGER NOT NULL DEFAULT 1,
    "disbursement_date" TIMESTAMP(3) NOT NULL,
    "first_due_date" TIMESTAMP(3),
    "status" TEXT NOT NULL DEFAULT 'ACTIVO',
    "destination" TEXT,
    "document_url" TEXT,
    "notes" TEXT,
    "created_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "company_loans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "company_loan_installments" (
    "id" TEXT NOT NULL,
    "loan_id" TEXT NOT NULL,
    "installment_number" INTEGER NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "due_date" TIMESTAMP(3) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDIENTE',
    "payment_date" TIMESTAMP(3),
    "payment_method" TEXT,
    "operation_number" TEXT,
    "voucher_url" TEXT,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "company_loan_installments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "company_loan_investments" (
    "id" TEXT NOT NULL,
    "loan_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "category" TEXT NOT NULL DEFAULT 'MATERIA_PRIMA',
    "invested_amount" DOUBLE PRECISION NOT NULL,
    "expected_return" DOUBLE PRECISION DEFAULT 0,
    "actual_return" DOUBLE PRECISION DEFAULT 0,
    "investment_date" TIMESTAMP(3) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'EN_CURSO',
    "notes" TEXT,
    "evidence_url" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "company_loan_investments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "company_loans_code_key" ON "company_loans"("code");

-- AddForeignKey
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'company_loans_created_by_id_fkey') THEN
        ALTER TABLE "company_loans" ADD CONSTRAINT "company_loans_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
END $$;

-- AddForeignKey
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'company_loan_installments_loan_id_fkey') THEN
        ALTER TABLE "company_loan_installments" ADD CONSTRAINT "company_loan_installments_loan_id_fkey" FOREIGN KEY ("loan_id") REFERENCES "company_loans"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;

-- AddForeignKey
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'company_loan_investments_loan_id_fkey') THEN
        ALTER TABLE "company_loan_investments" ADD CONSTRAINT "company_loan_investments_loan_id_fkey" FOREIGN KEY ("loan_id") REFERENCES "company_loans"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;

-- CreateTable
CREATE TABLE IF NOT EXISTS "inventory_audits" (
    "id" TEXT NOT NULL,
    "period" TEXT NOT NULL,
    "inventory_type" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'EN_PROCESO',
    "total_items" INTEGER NOT NULL DEFAULT 0,
    "matched_items" INTEGER NOT NULL DEFAULT 0,
    "mismatched_items" INTEGER NOT NULL DEFAULT 0,
    "total_difference" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "applied_adjustment" BOOLEAN NOT NULL DEFAULT false,
    "notes" TEXT,
    "user_id" TEXT,
    "user_name" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "closed_at" TIMESTAMP(3),

    CONSTRAINT "inventory_audits_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "inventory_audit_items" (
    "id" TEXT NOT NULL,
    "audit_id" TEXT NOT NULL,
    "variant_id" TEXT NOT NULL,
    "product_id" TEXT,
    "product_name" TEXT NOT NULL,
    "variant_sku" TEXT NOT NULL,
    "size" TEXT,
    "color" TEXT,
    "location" TEXT,
    "system_stock" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "counted_stock" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "difference" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "is_checked" BOOLEAN NOT NULL DEFAULT false,
    "observation" TEXT,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "inventory_audit_items_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "idx_inventory_audits_period_type" ON "inventory_audits"("period", "inventory_type");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "idx_inventory_audit_items_audit" ON "inventory_audit_items"("audit_id");

