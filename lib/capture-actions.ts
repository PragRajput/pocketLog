"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { sql } from "./db";
import { requireUserId } from "./auth-helpers";
import { hashKey } from "./capture";

export type DetectedPayment = {
  id: string; amount: number; description: string; paymentMethod: string | null;
  categoryId: string | null; rawText: string | null; createdAt: Date;
};

export async function getDetectedPayments(): Promise<DetectedPayment[]> {
  const userId = await requireUserId();
  return await sql`
    SELECT id, amount, description, "paymentMethod", "categoryId", "rawText", "createdAt"
    FROM "DetectedPayment" WHERE "userId" = ${userId} AND status = 'new' ORDER BY "createdAt" DESC
  ` as DetectedPayment[];
}

export async function confirmDetectedPayment(id: string, data: {
  amount: number; description: string; categoryId: string | null; tagId: string | null;
  paymentMethod: string | null; note: string | null;
  date?: Date; // only when changed: otherwise the moment the SMS arrived is kept
}) {
  const userId = await requireUserId();
  if (!(data.amount > 0)) throw new Error("Amount must be more than zero");
  const expenseId = crypto.randomUUID();
  // One statement, so a double tap can't log it twice.
  await sql`
    WITH done AS (
      UPDATE "DetectedPayment" SET status = 'logged', "expenseId" = ${expenseId}, "rawText" = NULL
      WHERE id = ${id} AND "userId" = ${userId} AND status = 'new' RETURNING *
    )
    INSERT INTO "Expense" (id, amount, description, date, "categoryId", "tagId", note, "paymentMethod", "payeeName", "userId", "createdAt", "updatedAt")
    SELECT ${expenseId}, ${data.amount}::float8, COALESCE(NULLIF(${data.description.trim()}, ''), description),
           COALESCE(${data.date ?? null}::timestamp, "createdAt" AT TIME ZONE 'UTC'),
           ${data.categoryId}, (SELECT id FROM "Tag" WHERE id = ${data.tagId} AND "userId" = ${userId}),
           ${data.note}, ${data.paymentMethod}, merchant, "userId", NOW(), NOW()
    FROM done
  `;
  revalidatePath("/", "layout");
}

export async function dismissDetectedPayment(id: string) {
  const userId = await requireUserId();
  await sql`
    UPDATE "DetectedPayment" SET status = 'dismissed', "rawText" = NULL
    WHERE id = ${id} AND "userId" = ${userId} AND status = 'new'
  `;
  revalidatePath("/", "layout");
}

export async function getCaptureStatus(): Promise<{ connected: boolean; lastAt: Date | null; lastResult: string | null }> {
  const userId = await requireUserId();
  const [row] = await sql`SELECT "captureKeyHash" IS NOT NULL AS connected, "captureLastAt", "captureLastResult" FROM "User" WHERE id = ${userId}`;
  return { connected: !!row?.connected, lastAt: row?.captureLastAt ?? null, lastResult: row?.captureLastResult ?? null };
}

// Returns the key once; only its hash is stored. Replaces any earlier key.
export async function createCaptureKey(): Promise<string> {
  const userId = await requireUserId();
  const key = `plk_${randomBytes(24).toString("base64url")}`;
  await sql`UPDATE "User" SET "captureKeyHash" = ${hashKey(key)}, "captureLastAt" = NULL, "captureLastResult" = NULL WHERE id = ${userId}`;
  revalidatePath("/settings");
  return key;
}

export async function removeCaptureKey() {
  const userId = await requireUserId();
  await sql`UPDATE "User" SET "captureKeyHash" = NULL, "captureLastAt" = NULL, "captureLastResult" = NULL WHERE id = ${userId}`;
  revalidatePath("/settings");
}
