import { sql } from "@/lib/db";
import { hashKey, recordCapture } from "@/lib/capture";
import { readMessage } from "@/lib/capture-body";

async function handle(userId: string, text: string) {
  if (!text) return { status: "empty" as const, message: "Connected, but no message text was received" };
  if (/^test$/i.test(text)) return { status: "ok" as const, message: "Pocketlog is connected" };
  return recordCapture(userId, text);
}

// Called by the user's phone with "Authorization: Bearer plk_…".
export async function POST(request: Request) {
  const key = request.headers.get("authorization")?.match(/^Bearer\s+(plk_[\w-]+)\s*$/i)?.[1];
  const [user] = key ? await sql`SELECT id FROM "User" WHERE "captureKeyHash" = ${hashKey(key)}` : [];
  if (!user) return Response.json({ status: "error", message: "Invalid capture key" }, { status: 401 });

  const text = await readMessage(request);
  const result = await handle(user.id, text);
  await sql`UPDATE "User" SET "captureLastAt" = NOW(), "captureLastResult" = ${result.status} WHERE id = ${user.id}`;
  // Enough to diagnose a phone's setup. Never log the message itself.
  console.log("capture", JSON.stringify({ result: result.status, type: request.headers.get("content-type"), length: text.length }));
  return Response.json(result, { status: result.status === "empty" ? 400 : 200 });
}
