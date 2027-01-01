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

-- No "userId" = a default category: everyone has it and nobody can delete it.
-- With a "userId" it belongs to that user only.
CREATE TABLE IF NOT EXISTS "Category" (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  color TEXT NOT NULL DEFAULT '#6366f1',
  icon TEXT NOT NULL DEFAULT 'tag'
);
ALTER TABLE "Category" ADD COLUMN IF NOT EXISTS "userId" TEXT REFERENCES "User"(id) ON DELETE CASCADE;
ALTER TABLE "Category" DROP CONSTRAINT IF EXISTS "Category_name_key"; -- two users can pick the same name
CREATE UNIQUE INDEX IF NOT EXISTS idx_category_default_name ON "Category"(lower(name)) WHERE "userId" IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_category_user_name ON "Category"("userId", lower(name)) WHERE "userId" IS NOT NULL;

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

-- A waiting payment must not point at a deleted category or tag, or it can't be logged.
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'PendingPayment_categoryId_fkey') THEN
    UPDATE "PendingPayment" SET "categoryId" = NULL WHERE "categoryId" NOT IN (SELECT id FROM "Category");
    UPDATE "PendingPayment" SET "tagId" = NULL WHERE "tagId" NOT IN (SELECT id FROM "Tag");
    ALTER TABLE "PendingPayment"
      ADD CONSTRAINT "PendingPayment_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"(id) ON DELETE SET NULL,
      ADD CONSTRAINT "PendingPayment_tagId_fkey" FOREIGN KEY ("tagId") REFERENCES "Tag"(id) ON DELETE SET NULL;
  END IF;
END $$;

-- Default categories. To add one or change a colour, edit this list and deploy.
-- lib/category-hints.ts uses these names.
INSERT INTO "Category" (id, name, color, icon)
SELECT gen_random_uuid()::text, v.name, v.color, v.icon
FROM (VALUES
  ('Groceries', '#22c55e', 'shopping-cart'),
  ('Food', '#b45309', 'cookie'),
  ('Dining Out', '#f97316', 'utensils'),
  ('Shopping', '#e11d48', 'shopping-bag'),
  ('Clothing', '#ec4899', 'shirt'),
  ('Personal Care', '#f472b6', 'scissors'),
  ('Travel', '#0284c7', 'plane'),
  ('Hotel / Stay', '#7c3aed', 'bed'),
  ('Auto / Cab', '#0ea5e9', 'car'),
  ('Petrol / Fuel', '#f59e0b', 'fuel'),
  ('Rent', '#14b8a6', 'home'),
  ('Household', '#84cc16', 'wrench'),
  ('House Help', '#0f766e', 'users'),
  ('Electricity Bill', '#eab308', 'zap'),
  ('Gas / Water Bill', '#ea580c', 'flame'),
  ('Mobile / Internet', '#8b5cf6', 'smartphone'),
  ('Subscriptions', '#c026d3', 'repeat'),
  ('Entertainment', '#a855f7', 'tv'),
  ('Medical', '#ef4444', 'heart'),
  ('Fitness', '#65a30d', 'dumbbell'),
  ('Education', '#6366f1', 'graduation-cap'),
  ('Insurance', '#1d4ed8', 'shield'),
  ('Loan / EMI', '#475569', 'landmark'),
  ('Taxes / Fees', '#78716c', 'file-text'),
  ('Investment', '#10b981', 'trending-up'),
  ('Money Transfer', '#06b6d4', 'send'),
  ('Gifts / Donations', '#be123c', 'gift'),
  ('Other', '#64748b', 'tag')
) AS v(name, color, icon)
ON CONFLICT (lower(name)) WHERE "userId" IS NULL
DO UPDATE SET name = excluded.name, color = excluded.color, icon = excluded.icon;

-- If a user already made a category that is now a default, move its payments to the default.
UPDATE "Expense" e SET "categoryId" = d.id FROM "Category" c, "Category" d
WHERE e."categoryId" = c.id AND c."userId" IS NOT NULL AND d."userId" IS NULL AND lower(d.name) = lower(c.name);
UPDATE "PendingPayment" p SET "categoryId" = d.id FROM "Category" c, "Category" d
WHERE p."categoryId" = c.id AND c."userId" IS NOT NULL AND d."userId" IS NULL AND lower(d.name) = lower(c.name);
UPDATE "DetectedPayment" p SET "categoryId" = d.id FROM "Category" c, "Category" d
WHERE p."categoryId" = c.id AND c."userId" IS NOT NULL AND d."userId" IS NULL AND lower(d.name) = lower(c.name);
DELETE FROM "Category" c USING "Category" d
WHERE c."userId" IS NOT NULL AND d."userId" IS NULL AND lower(d.name) = lower(c.name);
