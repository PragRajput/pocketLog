-- Full Pocketlog schema. Safe to re-run: every statement is idempotent.

CREATE TABLE IF NOT EXISTS "User" (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  email TEXT UNIQUE NOT NULL,
  name TEXT,
  "createdAt" TIMESTAMPTZ DEFAULT NOW()
);

-- Passwords moved to Amazon Cognito. Databases from before that still have this column.
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_schema = 'public' AND table_name = 'User' AND column_name = 'password') THEN
    ALTER TABLE "User" ALTER COLUMN password DROP NOT NULL;
  END IF;
END $$;

-- Categories are shared by all users; the app upserts them by name.
CREATE TABLE IF NOT EXISTS "Category" (
  id TEXT PRIMARY KEY,
  name TEXT UNIQUE NOT NULL,
  color TEXT NOT NULL DEFAULT '#6366f1',
  icon TEXT NOT NULL DEFAULT 'tag'
);

CREATE TABLE IF NOT EXISTS "Tag" (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  color TEXT NOT NULL DEFAULT '#0ea5e9',
  note TEXT,
  "userId" TEXT REFERENCES "User"(id) ON DELETE CASCADE,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE ("userId", name)
);

CREATE TABLE IF NOT EXISTS "Expense" (
  id TEXT PRIMARY KEY,
  amount DOUBLE PRECISION NOT NULL,
  description TEXT NOT NULL,
  date TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "categoryId" TEXT REFERENCES "Category"(id) ON DELETE SET NULL ON UPDATE CASCADE,
  "tagId" TEXT REFERENCES "Tag"(id) ON DELETE SET NULL ON UPDATE CASCADE,
  note TEXT,
  "paymentMethod" TEXT,
  "payeeVpa" TEXT,
  "payeeName" TEXT,
  "userId" TEXT REFERENCES "User"(id) ON DELETE CASCADE,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "PendingPayment" (
  id TEXT PRIMARY KEY,
  amount DOUBLE PRECISION NOT NULL,
  description TEXT NOT NULL,
  "payeeVpa" TEXT,
  "payeeName" TEXT,
  "categoryId" TEXT,
  "tagId" TEXT,
  note TEXT,
  "paymentMethod" TEXT,
  "userId" TEXT NOT NULL REFERENCES "User"(id) ON DELETE CASCADE,
  "createdAt" TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "EMI" (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  lender TEXT,
  amount DOUBLE PRECISION NOT NULL,
  tenure INTEGER NOT NULL,
  "startMonth" INTEGER NOT NULL,
  "startYear" INTEGER NOT NULL,
  "processingFee" DOUBLE PRECISION,
  "gstOnFee" DOUBLE PRECISION,
  "otherCharges" DOUBLE PRECISION,
  "otherChargesNote" TEXT,
  note TEXT,
  status TEXT NOT NULL DEFAULT 'active',
  "closedAt" TIMESTAMP(3),
  "userId" TEXT REFERENCES "User"(id) ON DELETE CASCADE,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "EMIPayment" (
  id TEXT PRIMARY KEY,
  "emiId" TEXT NOT NULL REFERENCES "EMI"(id) ON DELETE CASCADE,
  month INTEGER NOT NULL,
  year INTEGER NOT NULL,
  "installmentNo" INTEGER NOT NULL,
  "paidAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE ("emiId", month, year)
);

-- Automatic capture: phones forward bank SMS using a per-user key (stored hashed).
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "captureKeyHash" TEXT UNIQUE;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "captureLastAt" TIMESTAMPTZ;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "captureLastResult" TEXT;

CREATE TABLE IF NOT EXISTS "DetectedPayment" (
  id TEXT PRIMARY KEY,
  "userId" TEXT NOT NULL REFERENCES "User"(id) ON DELETE CASCADE,
  amount DOUBLE PRECISION NOT NULL,
  merchant TEXT,
  description TEXT NOT NULL,
  "paymentMethod" TEXT,
  "categoryId" TEXT REFERENCES "Category"(id) ON DELETE SET NULL,
  "rawText" TEXT,                          -- cleared once logged or dismissed
  "textHash" TEXT NOT NULL,                -- blocks the same SMS arriving twice
  status TEXT NOT NULL DEFAULT 'new',      -- new | logged | dismissed
  "expenseId" TEXT,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE ("userId", "textHash")
);
CREATE INDEX IF NOT EXISTS idx_detected_user_status ON "DetectedPayment"("userId", status);

CREATE INDEX IF NOT EXISTS idx_expense_user_created ON "Expense"("userId", "createdAt" DESC);
CREATE INDEX IF NOT EXISTS idx_expense_user_date ON "Expense"("userId", date DESC);
CREATE INDEX IF NOT EXISTS idx_expense_tag ON "Expense"("tagId");
CREATE INDEX IF NOT EXISTS idx_pending_user ON "PendingPayment"("userId");
CREATE INDEX IF NOT EXISTS idx_emi_user_status ON "EMI"("userId", status);

-- Default categories (mirrors CATEGORY_DEFAULTS in lib/utils.ts). Only on an
-- empty table, so categories deleted in Settings don't return on re-run.
INSERT INTO "Category" (id, name, color, icon)
SELECT gen_random_uuid()::text, v.name, v.color, v.icon
FROM (VALUES
  ('Groceries', '#22c55e', 'shopping-cart'),
  ('Food', '#b45309', 'cookie'),
  ('Dining Out', '#f97316', 'utensils'),
  ('Petrol / Fuel', '#f59e0b', 'fuel'),
  ('Auto / Cab', '#0ea5e9', 'car'),
  ('Electricity Bill', '#eab308', 'zap'),
  ('Mobile / Internet', '#8b5cf6', 'smartphone'),
  ('Medical', '#ef4444', 'heart'),
  ('Education', '#6366f1', 'graduation-cap'),
  ('Clothing', '#ec4899', 'shopping-bag'),
  ('Entertainment', '#a855f7', 'tv'),
  ('Rent', '#14b8a6', 'home'),
  ('Household', '#84cc16', 'wrench'),
  ('Money Transfer', '#06b6d4', 'send'),
  ('Investment', '#10b981', 'trending-up'),
  ('Other', '#64748b', 'tag')
) AS v(name, color, icon)
WHERE NOT EXISTS (SELECT 1 FROM "Category");
