import { sql } from "@/lib/db";
import { hashKey, recordCapture } from "@/lib/capture";

const MAX_LENGTH = 4000;

// iPhone Shortcuts sends JSON; Android automation apps send the SMS as plain
// text, because pasting it into JSON breaks on quotes and line breaks.
async function readText(request: Request): Promise<string> {
  const body = await request.text();
  if (body.length > MAX_LENGTH) return "";
  if (request.headers.get("content-type")?.includes("application/json")) {
    try {
      const text = JSON.parse(body)?.text;
      return typeof text === "string" ? text : "";
    } catch { /* not really JSON: use it as is */ }
  }
  return body;
}

// Called by the user's phone with "Authorization: Bearer plk_…".
export async function POST(request: Request) {
  const key = request.headers.get("authorization")?.match(/^Bearer\s+(plk_[\w-]+)\s*$/i)?.[1];
  const [user] = key
    ? await sql`UPDATE "User" SET "captureLastAt" = NOW() WHERE "captureKeyHash" = ${hashKey(key)} RETURNING id`
    : [];
  if (!user) return Response.json({ status: "error", message: "Invalid capture key" }, { status: 401 });

  const text = (await readText(request)).trim();
  if (!text) return Response.json({ status: "error", message: "No message text received" }, { status: 400 });
  if (/^test$/i.test(text)) return Response.json({ status: "ok", message: "Pocketlog is connected" });
  return Response.json(await recordCapture(user.id, text));
}
