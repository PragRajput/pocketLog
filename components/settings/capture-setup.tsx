"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { createCaptureKey, removeCaptureKey } from "@/lib/capture-actions";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { formatWhen } from "@/lib/dates";
import { toast, toastFailed } from "@/lib/toast";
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
  const when = formatWhen(lastAt);
  if (result === "empty") return `Last contact: ${when}. The message had no text, which is normal if you tapped play in Shortcuts. If it was a real SMS, set the value of “text” to Shortcut Input.`;
  if (result === "ignored") return `Last message: ${when}. It wasn't a payment, so it was skipped.`;
  if (!result) return `Last contact: ${when}.`;
  return `Working. Last payment SMS: ${when}.`;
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
  const [asking, setAsking] = useState<"replace" | "off" | null>(null);

  function createKey() {
    startTransition(async () => {
      try { setKey(await createCaptureKey()); setAsking(null); } catch { toastFailed("make a new key"); }
    });
  }
  function turnOff() {
    startTransition(async () => {
      try { await removeCaptureKey(); setKey(null); setAsking(null); } catch { toastFailed("turn it off"); }
    });
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-gray-600">
        {!connected
          ? "Not set up yet."
          : lastAt
            ? statusText(lastAt, lastResult)
            : "Waiting for the first message from your phone."}
      </p>

      <div className="flex flex-wrap gap-2">
        <Button disabled={isPending} variant={connected ? "outline" : "default"} onClick={() => (connected ? setAsking("replace") : createKey())}>
          {connected ? "Replace key" : "Set up"}
        </Button>
        {connected && (
          <Button disabled={isPending} variant="ghost" onClick={() => setAsking("off")}>
            Turn off
          </Button>
        )}
      </div>
      <ConfirmDialog
        open={asking !== null} onOpenChange={(open) => !open && setAsking(null)}
        title={asking === "off" ? "Turn off bank SMS?" : "Replace the key?"}
        description={asking === "off"
          ? "Your phone will stop sending payments here. To turn it on again, you'll need to put a new key in every shortcut."
          : "The old key stops working straight away. You'll need to put the new one in every shortcut on your phone."}
        confirmLabel={asking === "off" ? "Turn off" : "Replace key"}
        onConfirm={asking === "off" ? turnOff : createKey} isPending={isPending}
      />

      {key && (
        <div className="space-y-4">
          <CopyField label="Address" value={url} />
          <CopyField label="Authorization" value={`Bearer ${key}`} />
          <p className="text-xs text-amber-700 bg-amber-50 rounded-lg px-3 py-2">
            Copy this now, because you won&apos;t see it again. It works on all your phones. Don&apos;t share it.
          </p>
          <div>
            <div className="inline-flex rounded-lg bg-gray-100 p-0.5 mb-3">
              {(Object.keys(STEPS) as (keyof typeof STEPS)[]).map((name) => (
                <button
                  key={name} type="button" onClick={() => setPhone(name)} aria-pressed={phone === name}
                  className={cn("rounded-md px-4 py-2 text-sm font-medium md:py-1", phone === name ? "bg-white shadow-sm text-gray-900" : "text-gray-600")}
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
