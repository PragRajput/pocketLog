"use server";

import { revalidatePath } from "next/cache";
import { sql } from "./db";
import { requireUserId } from "./auth-helpers";
import { MONTHS_SHORT, currentMonth, dayKey, shiftMonth, startOfMonth } from "./dates";

// Totals, pickers and the bell appear on every page, so any change refreshes them all.
const refresh = () => revalidatePath("/", "layout");

function checkExpense(data: { amount?: number; description?: string }) {
  if (data.amount !== undefined && !(data.amount > 0)) throw new Error("Amount must be more than zero");
  if (data.description !== undefined && !data.description.trim()) throw new Error("Description is missing");
}

// The day a payment counts towards, in India.
const DAY = `(e.date AT TIME ZONE 'UTC' AT TIME ZONE 'Asia/Kolkata')::date`;

// ─── Types ────────────────────────────────────────────────

export type Category = { id: string; name: string; color: string; icon: string; isDefault: boolean };
export type Tag = { id: string; name: string; color: string; note: string | null; createdAt: Date };
export type Expense = {
  id: string; amount: number; description: string; date: Date;
  categoryId: string | null; tagId: string | null;
  note: string | null; paymentMethod: string | null;
  payeeVpa: string | null; payeeName: string | null;
  createdAt: Date; updatedAt: Date;
};
export type ExpenseWithRelations = Expense & {
  category: Omit<Category, "isDefault"> | null; tag: Tag | null;
};
export type TagWithExpenses = Tag & { expenses: Pick<Expense, "id" | "amount" | "date">[] };

export type PendingPayment = {
  id: string; amount: number; description: string;
  payeeVpa: string | null; payeeName: string | null;
  categoryId: string | null; tagId: string | null;
  note: string | null; paymentMethod: string | null; createdAt: Date;
};
export type RecentPayee = { vpa: string; name: string | null };

// ─── Categories ──────────────────────────────────────────

/** The defaults everyone has, plus the user's own. */
export async function getCategories(): Promise<Category[]> {
  const userId = await requireUserId();
  return sql`
    SELECT id, name, color, icon, "userId" IS NULL AS "isDefault"
    FROM "Category" WHERE "userId" IS NULL OR "userId" = ${userId}
    ORDER BY lower(name)
  ` as unknown as Promise<Category[]>;
}

/** `existed` means the user already has that name, as a default or their own. Nothing is added. */
export async function addCategory(data: { name: string; color: string }): Promise<{ name: string; existed: boolean }> {
  const userId = await requireUserId();
  const [existing] = await sql`
    SELECT name FROM "Category"
    WHERE lower(name) = lower(${data.name}) AND ("userId" IS NULL OR "userId" = ${userId}) LIMIT 1
  `;
  if (existing) return { name: existing.name as string, existed: true };
  await sql`
    INSERT INTO "Category" (id, name, color, icon, "userId")
    VALUES (${crypto.randomUUID()}, ${data.name}, ${data.color}, 'tag', ${userId})
  `;
  refresh();
  return { name: data.name, existed: false };
}

/** Only the user's own categories can be deleted, never a default. */
export async function deleteCategory(id: string) {
  const userId = await requireUserId();
  await sql`DELETE FROM "Category" WHERE id = ${id} AND "userId" = ${userId}`;
  refresh();
}

// ─── Tags ─────────────────────────────────────────────────

export async function getTags(): Promise<TagWithExpenses[]> {
  const userId = await requireUserId();
  return sql`
    SELECT t.*,
      COALESCE((
        SELECT json_agg(json_build_object('id', e.id, 'amount', e.amount, 'date', e.date AT TIME ZONE 'UTC'))
        FROM "Expense" e WHERE e."tagId" = t.id AND e."userId" = ${userId}
      ), '[]') AS expenses
    FROM "Tag" t WHERE t."userId" = ${userId}
    ORDER BY t.name ASC
  ` as unknown as Promise<TagWithExpenses[]>;
}

/** `existed` means the name was taken: that tag is returned unchanged. */
export async function createTag(data: { name: string; color?: string; note?: string }): Promise<{ tag: Tag; existed: boolean }> {
  const userId = await requireUserId();
  const existing = await sql`SELECT * FROM "Tag" WHERE lower(name) = lower(${data.name}) AND "userId" = ${userId} LIMIT 1`;
  if (existing[0]) return { tag: existing[0] as Tag, existed: true };
  const rows = await sql`
    INSERT INTO "Tag" (id, name, color, note, "userId", "createdAt")
    VALUES (${crypto.randomUUID()}, ${data.name}, ${data.color ?? "#0ea5e9"}, ${data.note ?? null}, ${userId}, NOW())
    RETURNING *
  `;
  refresh();
  return { tag: rows[0] as Tag, existed: false };
}

/** False if another tag already has that name. */
export async function updateTag(id: string, data: { name: string; color: string; note: string | null }): Promise<boolean> {
  const userId = await requireUserId();
  const taken = await sql`SELECT 1 FROM "Tag" WHERE lower(name) = lower(${data.name}) AND "userId" = ${userId} AND id <> ${id} LIMIT 1`;
  if (taken[0]) return false;
  await sql`
    UPDATE "Tag" SET name = ${data.name}, color = ${data.color}, note = ${data.note}
    WHERE id = ${id} AND "userId" = ${userId}
  `;
  refresh();
  return true;
}

export async function deleteTag(id: string) {
  const userId = await requireUserId();
  await sql`DELETE FROM "Tag" WHERE id = ${id} AND "userId" = ${userId}`;
  refresh();
}

// ─── Expenses ─────────────────────────────────────────────

export async function getExpenses(filters?: {
  categoryId?: string; tagId?: string; tagMode?: "eq" | "ne";
  search?: string; from?: Date; before?: Date;
}): Promise<ExpenseWithRelations[]> {
  const userId = await requireUserId();
  const params: unknown[] = [userId];
  const conds: string[] = [`e."userId" = $1`];
  const p = (v: unknown) => { params.push(v); return `$${params.length}`; };

  if (filters?.categoryId) conds.push(`e."categoryId" = ${p(filters.categoryId)}`);
  if (filters?.tagId) {
    // "ne" keeps untagged expenses and any other tag; only the chosen tag is excluded.
    conds.push(
      filters.tagMode === "ne"
        ? `e."tagId" IS DISTINCT FROM ${p(filters.tagId)}`
        : `e."tagId" = ${p(filters.tagId)}`,
    );
  }
  if (filters?.search) {
    const pat = p(`%${filters.search.replace(/[\\%_]/g, "\\$&")}%`);
    conds.push(`(e.description ILIKE ${pat} OR e.note ILIKE ${pat} OR EXISTS (SELECT 1 FROM "Tag" t WHERE t.id = e."tagId" AND t.name ILIKE ${pat}))`);
  }
  if (filters?.from) conds.push(`e.date >= ${p(filters.from)}`);
  if (filters?.before) conds.push(`e.date < ${p(filters.before)}`);

  return sql(
    `SELECT e.*,
      (SELECT row_to_json(c.*) FROM "Category" c WHERE c.id = e."categoryId") AS category,
      (SELECT row_to_json(t.*) FROM "Tag" t WHERE t.id = e."tagId") AS tag
    FROM "Expense" e WHERE ${conds.join(" AND ")}
    ORDER BY ${DAY} DESC, e."createdAt" DESC`,
    params,
  ) as unknown as Promise<ExpenseWithRelations[]>;
}

export async function createExpense(data: {
  amount: number; description: string; date: Date;
  categoryId?: string | null; tagId?: string | null; note?: string | null; paymentMethod?: string | null;
  payeeVpa?: string; payeeName?: string;
}): Promise<Expense> {
  const userId = await requireUserId();
  checkExpense(data);
  const rows = await sql`
    INSERT INTO "Expense" (id, amount, description, date, "categoryId", "tagId", note, "paymentMethod", "payeeVpa", "payeeName", "userId", "createdAt", "updatedAt")
    VALUES (${crypto.randomUUID()}, ${data.amount}, ${data.description}, ${data.date},
            ${data.categoryId ?? null}, ${data.tagId ?? null},
            ${data.note ?? null}, ${data.paymentMethod ?? null},
            ${data.payeeVpa ?? null}, ${data.payeeName ?? null}, ${userId}, NOW(), NOW())
    RETURNING *
  `;
  refresh();
  return rows[0] as Expense;
}

export async function updateExpense(id: string, data: {
  amount?: number; description?: string; date?: Date;
  categoryId?: string | null; tagId?: string | null; note?: string | null; paymentMethod?: string | null;
}): Promise<Expense> {
  const userId = await requireUserId();
  checkExpense(data);
  const sets: string[] = ['"updatedAt" = NOW()'];
  const params: unknown[] = [];
  const add = (col: string, val: unknown) => { params.push(val); sets.push(`"${col}" = $${params.length}`); };
  if (data.amount !== undefined) add("amount", data.amount);
  if (data.description !== undefined) add("description", data.description);
  if (data.date !== undefined) add("date", data.date);
  if (data.categoryId !== undefined) add("categoryId", data.categoryId);
  if (data.tagId !== undefined) add("tagId", data.tagId);
  if (data.note !== undefined) add("note", data.note);
  if (data.paymentMethod !== undefined) add("paymentMethod", data.paymentMethod);
  params.push(id); params.push(userId);
  const rows = await sql(`UPDATE "Expense" SET ${sets.join(", ")} WHERE id = $${params.length - 1} AND "userId" = $${params.length} RETURNING *`, params);
  refresh();
  return rows[0] as Expense;
}

export async function deleteExpense(id: string) {
  const userId = await requireUserId();
  await sql`DELETE FROM "Expense" WHERE id = ${id} AND "userId" = ${userId}`;
  refresh();
}

// ─── UPI Pay: pending payments + recent payees ────────────

export async function getPendingPayments(): Promise<PendingPayment[]> {
  const userId = await requireUserId();
  return sql`
    SELECT * FROM "PendingPayment" WHERE "userId" = ${userId} ORDER BY "createdAt" DESC
  ` as unknown as Promise<PendingPayment[]>;
}

export async function createPendingPayment(data: {
  amount: number; description: string;
  payeeVpa?: string; payeeName?: string;
  categoryId?: string; tagId?: string; note?: string; paymentMethod?: string;
}): Promise<PendingPayment> {
  const userId = await requireUserId();
  const rows = await sql`
    INSERT INTO "PendingPayment" (id, amount, description, "payeeVpa", "payeeName", "categoryId", "tagId", note, "paymentMethod", "userId", "createdAt")
    VALUES (${crypto.randomUUID()}, ${data.amount}, ${data.description},
            ${data.payeeVpa ?? null}, ${data.payeeName ?? null},
            ${data.categoryId ?? null}, ${data.tagId ?? null},
            ${data.note ?? null}, ${data.paymentMethod ?? null}, ${userId}, NOW())
    RETURNING *
  `;
  refresh();
  return rows[0] as PendingPayment;
}

// Confirm a pending payment → turn it into a real expense and remove the pending row.
export async function confirmPendingPayment(id: string): Promise<void> {
  const userId = await requireUserId();
  // One statement, so a double tap or a bank SMS arriving at the same moment
  // can't log the payment twice.
  await sql`
    WITH moved AS (
      DELETE FROM "PendingPayment" WHERE id = ${id} AND "userId" = ${userId} RETURNING *
    )
    INSERT INTO "Expense" (id, amount, description, date, "categoryId", "tagId", note, "paymentMethod", "payeeVpa", "payeeName", "userId", "createdAt", "updatedAt")
    SELECT ${crypto.randomUUID()}, amount, description, NOW(), "categoryId", "tagId", note, "paymentMethod", "payeeVpa", "payeeName", "userId", NOW(), NOW()
    FROM moved
  `;
  refresh();
}

export async function deletePendingPayment(id: string): Promise<void> {
  const userId = await requireUserId();
  await sql`DELETE FROM "PendingPayment" WHERE id = ${id} AND "userId" = ${userId}`;
  refresh();
}

// Distinct payees from confirmed expenses, most-recently-used first.
export async function getRecentPayees(): Promise<RecentPayee[]> {
  const userId = await requireUserId();
  return sql`
    SELECT "payeeVpa" AS vpa,
           (array_agg("payeeName" ORDER BY "createdAt" DESC))[1] AS name
    FROM "Expense"
    WHERE "userId" = ${userId} AND "payeeVpa" IS NOT NULL AND "payeeVpa" <> ''
    GROUP BY "payeeVpa"
    ORDER BY MAX("createdAt") DESC
    LIMIT 12
  ` as unknown as Promise<RecentPayee[]>;
}

// ─── Dashboard stats ──────────────────────────────────────

export async function getDashboardStats() {
  const userId = await requireUserId();
  const { year, month } = currentMonth();
  const monthStart = startOfMonth(year, month);
  const nextMonth = startOfMonth(year, month + 1);
  const trendStart = startOfMonth(year, month - 5); // oldest month in the 6-month trend

  const [scalarRow, recentExpenses, trendRows, byCategoryRows] = await Promise.all([
    // All-time count/avg + this-month total in a single pass.
    sql`
      SELECT
        COUNT(*) AS count,
        COALESCE(AVG(amount), 0) AS avg,
        COALESCE(SUM(amount) FILTER (WHERE date >= ${monthStart} AND date < ${nextMonth}), 0) AS month_total
      FROM "Expense" WHERE "userId" = ${userId}
    `,
    sql(
      `SELECT e.*,
        (SELECT row_to_json(c.*) FROM "Category" c WHERE c.id = e."categoryId") AS category,
        (SELECT row_to_json(t.*) FROM "Tag" t WHERE t.id = e."tagId") AS tag
      FROM "Expense" e WHERE e."userId" = $1
      ORDER BY ${DAY} DESC, e."createdAt" DESC LIMIT 8`,
      [userId],
    ),
    // Whole 6-month trend in one grouped query instead of 6 round-trips.
    sql`
      SELECT to_char(date AT TIME ZONE 'UTC' AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM') AS month, SUM(amount) AS amount
      FROM "Expense"
      WHERE "userId" = ${userId} AND date >= ${trendStart} AND date < ${nextMonth}
      GROUP BY 1
    `,
    // Top categories this month
    sql`
      SELECT c.name, c.color, COALESCE(SUM(e.amount), 0) AS total, COUNT(e.id) AS count
      FROM "Category" c
      JOIN "Expense" e ON e."categoryId" = c.id
      WHERE e."userId" = ${userId} AND e.date >= ${monthStart} AND e.date < ${nextMonth}
      GROUP BY c.id, c.name, c.color
      ORDER BY total DESC
      LIMIT 5
    `,
  ]);

  // Map grouped sums back onto a fixed 6-slot (oldest → newest) timeline,
  // filling months with no spending as 0.
  const trendByMonth = new Map(trendRows.map((r) => [r.month as string, Number(r.amount)]));
  const monthlyTrend = Array.from({ length: 6 }, (_, i) => {
    const m = shiftMonth(year, month, i - 5);
    return {
      month: `${MONTHS_SHORT[m.month - 1]} ${String(m.year).slice(2)}`,
      amount: trendByMonth.get(dayKey(startOfMonth(m.year, m.month)).slice(0, 7)) ?? 0,
    };
  });

  return {
    totalThisMonth: Number(scalarRow[0].month_total),
    totalExpenses: Number(scalarRow[0].count),
    avgExpense: Number(scalarRow[0].avg),
    recentExpenses: recentExpenses as ExpenseWithRelations[],
    monthlyTrend,
    topCategories: (byCategoryRows as { name: string; color: string; total: number; count: number }[])
      .map(r => ({ name: r.name, color: r.color, total: Number(r.total), count: Number(r.count) })),
  };
}
