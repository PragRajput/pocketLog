import { createHash } from "node:crypto";
import { sql } from "./db";
import { isOutgoingPayment, parseSharedPayment } from "./parse-payment";

export const hashKey = (value: string) => createHash("sha256").update(value).digest("hex");

export type CaptureResult = { status: "detected" | "confirmed" | "duplicate" | "ignored"; message: string };

// First guess for payees never seen before. Names match the default categories.
const CATEGORY_HINTS: [RegExp, string][] = [
  [/electric|bescom|tneb|tangedco|msedcl|mahavitaran|bses|tata power|adani e|uppcl|pspcl|discom|torrent power/i, "Electricity Bill"],
  [/\bjio|airtel|\bvi\b|vodafone|bsnl|recharge|broadband|act fibernet/i, "Mobile / Internet"],
  [/swiggy|zomato|restaurant|cafe|dominos/i, "Dining Out"],
  [/blinkit|zepto|bigbasket|instamart|dmart|grocer/i, "Groceries"],
  [/uber|\bola\b|rapido/i, "Auto / Cab"],
  [/petrol|fuel|indian ?oil|bharat petroleum|\bhpcl|\bbpcl|\biocl/i, "Petrol / Fuel"],
  [/netflix|spotify|hotstar|bookmyshow/i, "Entertainment"],
  [/pharma|apollo|hospital|medic|1mg/i, "Medical"],
  [/myntra|ajio|nykaa/i, "Clothing"],
];

async function suggest(userId: string, merchant: string | null) {
  if (!merchant) return { description: "Bank payment", categoryId: null };
  // Reuse however this payee was logged last time.
  const [last] = await sql`
    SELECT description, "categoryId" FROM "Expense"
    WHERE "userId" = ${userId} AND (lower("payeeName") = lower(${merchant}) OR lower(description) = lower(${merchant}))
    ORDER BY "createdAt" DESC LIMIT 1
  `;
  if (last?.categoryId) return { description: last.description as string, categoryId: last.categoryId as string };
  const hint = CATEGORY_HINTS.find(([re]) => re.test(merchant))?.[1];
  const [category] = hint ? await sql`SELECT id FROM "Category" WHERE name = ${hint} LIMIT 1` : [];
  return { description: (last?.description as string) ?? merchant, categoryId: (category?.id as string) ?? null };
}

export async function recordCapture(userId: string, text: string): Promise<CaptureResult> {
  const { amount, merchant, paymentMethod } = parseSharedPayment(text);
  if (!amount || !isOutgoingPayment(text)) return { status: "ignored", message: "Not an outgoing payment" };
  const money = `₹${amount.toLocaleString("en-IN")}`;

  const id = crypto.randomUUID();
  const { description, categoryId } = await suggest(userId, merchant);
  // Bank messages carry a reference or time, so identical text is a resend.
  const inserted = await sql`
    INSERT INTO "DetectedPayment" (id, "userId", amount, merchant, description, "paymentMethod", "categoryId", "rawText", "textHash")
    VALUES (${id}, ${userId}, ${amount}, ${merchant}, ${description}, ${paymentMethod}, ${categoryId}, ${text}, ${hashKey(text.replace(/\s+/g, " ").trim())})
    ON CONFLICT ("userId", "textHash") DO NOTHING
    RETURNING id
  `;
  if (!inserted.length) return { status: "duplicate", message: `${money} was already captured` };

  // Scan & Pay started this payment: the SMS is the proof it went through.
  const expenseId = crypto.randomUUID();
  const confirmed = await sql`
    WITH moved AS (
      DELETE FROM "PendingPayment" WHERE id = (
        SELECT id FROM "PendingPayment"
        WHERE "userId" = ${userId} AND amount = ${amount} AND "createdAt" > NOW() - INTERVAL '1 hour'
        ORDER BY "createdAt" LIMIT 1
      ) RETURNING *
    )
    INSERT INTO "Expense" (id, amount, description, date, "categoryId", "tagId", note, "paymentMethod", "payeeVpa", "payeeName", "userId", "createdAt", "updatedAt")
    SELECT ${expenseId}, amount, description, NOW(), "categoryId", "tagId", note, "paymentMethod", "payeeVpa", "payeeName", "userId", NOW(), NOW()
    FROM moved RETURNING id
  `;
  // Or "Paid" was tapped before the SMS arrived. Each expense absorbs one SMS.
  const [logged] = confirmed.length ? confirmed : await sql`
    SELECT e.id FROM "Expense" e
    WHERE e."userId" = ${userId} AND e.amount = ${amount} AND e."payeeVpa" IS NOT NULL
      AND e."createdAt" > LOCALTIMESTAMP - INTERVAL '15 minutes'
      AND NOT EXISTS (SELECT 1 FROM "DetectedPayment" d WHERE d."expenseId" = e.id)
    ORDER BY e."createdAt" LIMIT 1
  `;
  if (logged) {
    await sql`UPDATE "DetectedPayment" SET status = 'logged', "expenseId" = ${logged.id}, "rawText" = NULL WHERE id = ${id}`;
    return { status: "confirmed", message: `${money} matched your Scan & Pay` };
  }
  return { status: "detected", message: `${money} to ${description}: open Pocketlog to confirm` };
}
