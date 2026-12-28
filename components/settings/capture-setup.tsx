"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { createCaptureKey, removeCaptureKey } from "@/lib/capture-actions";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { Copy } from "lucide-react";

interface Props { url: string; connected: boolean; lastAt: Date | null; lastResult: string | null }

function CopyField({ label, value }: { label: string; value: string }) {
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      toast({ title: `${label} copied`, variant: "success" });
    } catch {
      toast({ title: "Couldn't copy", description: "Select the text and copy it instead.", variant: "error" });
    }
  }
  return (
    <div>
      <p className="text-xs text-gray-500 mb-1">{label}</p>
      <div className="flex items-center gap-2">
        <code className="flex-1 min-w-0 break-all rounded-lg bg-gray-50 border border-gray-100 px-3 py-2 text-xs text-gray-700">{value}</code>
        <Button size="icon" variant="outline" onClick={copy} aria-label={`Copy ${label}`}><Copy size={14} /></Button>
      </div>
    </div>
  );
}

function statusText(lastAt: Date, result: string | null) {
  const when = new Date(lastAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" });
  if (result === "empty") return `Your phone connected on ${when}, but sent no message text. That's normal if you tapped play. If a real SMS arrived, set the value of “text” to Shortcut Input.`;
  if (result === "ignored") return `Your phone sent a message on ${when}, but it didn't look like a payment you made, so it was skipped.`;
  if (!result) return `Your phone last connected on ${when}.`;
  return `Working. Last message received ${when}.`;
}

const STEPS = {
  iPhone: [
    "Open the Shortcuts app (not its page in Settings). Go to Library, then Automation, and tap +. If it asks you to describe a shortcut, tap Edit.",
    "Tap Automation, then Message. On iOS 26 or earlier, use the Automation tab at the bottom instead.",
    "Change Sender to Message, so it reads “Message contains”, and type “debited”. Tap the arrow beside it and turn Confirm Before Run off. On iOS 26 or earlier, choose Run Immediately.",
    "Add the action Get Contents of URL and paste the address above. Set Method to POST.",
    "Under Headers, add Authorization with the value above.",
    "Set Request Body to JSON and add a text field named text. For its value, pick the Shortcut Input variable instead of typing it.",
    "Test it with a real SMS. The play button sends an empty message.",
    "Repeat for “spent” and “Sent Rs”, typed exactly as in your bank's messages.",
    "For anything missed: make a normal shortcut with the same action, using Clipboard as the text. Copy an SMS, then run it.",
  ],
  Android: [
    "Install MacroDroid, create a macro, and add the trigger SMS Received.",
    "Limit it to messages containing “debited”, “spent” or “sent”, so personal messages stay on your phone.",
    "Add the action HTTP Request, choose POST, and paste the address above.",
    "Add a header named Authorization with the value above.",
    "Set the content type to text/plain and the body to the SMS message, using the magic text button.",
    "Save, and turn off battery optimisation for MacroDroid so it keeps running.",
    "For anything missed: share the SMS to Pocketlog, once the app is installed on your home screen.",
  ],
};

export function CaptureSetup({ url, connected, lastAt, lastResult }: Props) {
  const [key, setKey] = useState<string | null>(null);
  const [phone, setPhone] = useState<keyof typeof STEPS>("iPhone");
  const [isPending, startTransition] = useTransition();

  return (
    <div className="space-y-4">
      <p className="text-sm text-gray-600">
        {!connected
          ? "Not set up yet."
          : lastAt
            ? statusText(lastAt, lastResult)
            : "Key created. Waiting for the first message from your phone."}
      </p>

      <div className="flex flex-wrap gap-2">
        <Button disabled={isPending} variant={connected ? "outline" : "default"} onClick={() => startTransition(async () => setKey(await createCaptureKey()))}>
          {connected ? "Replace key" : "Set up capture"}
        </Button>
        {connected && (
          <Button disabled={isPending} variant="ghost" onClick={() => startTransition(async () => { await removeCaptureKey(); setKey(null); })}>
            Turn off
          </Button>
        )}
      </div>
      {connected && !key && <p className="text-xs text-gray-400">Replacing the key disconnects every phone using the current one.</p>}

      {key && (
        <div className="space-y-4">
          <CopyField label="Address" value={url} />
          <CopyField label="Authorization" value={`Bearer ${key}`} />
          <p className="text-xs text-amber-700 bg-amber-50 rounded-lg px-3 py-2">
            Copy this now, it won&apos;t be shown again. Use the same key on all your phones and keep it private.
          </p>
          <div>
            <div className="inline-flex rounded-lg bg-gray-100 p-0.5 mb-3">
              {(Object.keys(STEPS) as (keyof typeof STEPS)[]).map((name) => (
                <button
                  key={name} type="button" onClick={() => setPhone(name)} aria-pressed={phone === name}
                  className={cn("rounded-md px-3 py-1 text-sm font-medium", phone === name ? "bg-white shadow-sm text-gray-900" : "text-gray-500")}
                >
                  {name}
                </button>
              ))}
            </div>
            <ol className="list-decimal pl-5 space-y-1.5 text-sm text-gray-600">
              {STEPS[phone].map((step) => <li key={step}>{step}</li>)}
            </ol>
          </div>
        </div>
      )}
    </div>
  );
}
