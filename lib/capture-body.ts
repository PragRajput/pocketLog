const MAX_BODY = 50_000;
const MAX_TEXT = 4_000;

function strings(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (value && typeof value === "object") return Object.values(value).flatMap(strings);
  return [];
}

// Phones send the SMS as JSON, a form or plain text depending on how the
// automation was set up, and the field may not be called "text". Accept them all.
export async function readMessage(request: Request): Promise<string> {
  const raw = await request.arrayBuffer();
  if (raw.byteLength > MAX_BODY) return "";
  const type = request.headers.get("content-type") ?? "";
  const body = new TextDecoder().decode(raw);
  let text = body;
  if (/multipart\/form-data|x-www-form-urlencoded/i.test(type)) {
    try {
      const form = await new Response(raw, { headers: { "content-type": type } }).formData();
      const parts = await Promise.all([...form.values()].map((v) => (typeof v === "string" ? v : v.text())));
      text = parts.join("\n");
    } catch { /* not really a form: use it as is */ }
  } else if (/^\s*[{["]/.test(body)) {
    try {
      const data = JSON.parse(body);
      text = typeof data?.text === "string" && data.text.trim() ? data.text : strings(data).join("\n");
    } catch { /* not really JSON: use it as is */ }
  }
  return text.trim().slice(0, MAX_TEXT);
}
