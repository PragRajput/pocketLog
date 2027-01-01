"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogTrigger,
} from "@/components/ui/dialog";
import { AmountInput } from "@/components/fields/amount-input";
import { CategorySelect, type CategoryOption } from "@/components/fields/category-select";
import { TagSelect, type TagOption } from "@/components/fields/tag-select";
import { QrScanner } from "./qr-scanner";
import { createPendingPayment } from "@/lib/actions";
import { buildUpiUrl, parseUpiQr, isValidVpa } from "@/lib/upi";
import { toast, toastFailed } from "@/lib/toast";
import { formatCurrency } from "@/lib/utils";
import { QrCode, ScanLine, ArrowLeft, Loader2, Wallet } from "lucide-react";

interface RecentPayee { vpa: string; name: string | null }

interface Props {
  categories: CategoryOption[];
  tags: TagOption[];
  recentPayees: RecentPayee[];
  trigger?: React.ReactNode;
}

type Step = "choose" | "scan" | "details";
const TITLES: Record<Step, string> = { choose: "Scan & Pay", scan: "Scan a QR code", details: "Payment details" };

export function UpiPayDialog({ trigger, ...props }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger ?? <Button variant="outline"><ScanLine size={16} /> Scan &amp; Pay</Button>}
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <PaySteps {...props} onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

// Mounted only while the pop-up is open, so every payment starts empty.
function PaySteps({ categories, tags, recentPayees, onDone }: Omit<Props, "trigger"> & { onDone: () => void }) {
  const [step, setStep] = useState<Step>("choose");
  const [isPending, startTransition] = useTransition();

  const [vpa, setVpa] = useState("");
  const [payeeName, setPayeeName] = useState("");
  const [manualVpa, setManualVpa] = useState("");

  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [tagId, setTagId] = useState("");
  const [note, setNote] = useState("");

  function pickPayee(payeeVpa: string, name: string | null, prefillAmount?: string | null) {
    setVpa(payeeVpa);
    setPayeeName(name ?? "");
    setDescription(name ?? "");
    setAmount(prefillAmount ?? "");
    setStep("details");
  }

  function handleScan(raw: string) {
    const parsed = parseUpiQr(raw);
    if (!parsed) {
      toast({ title: "That isn't a UPI code", description: "Try another QR code, or type the UPI ID.", variant: "error" });
      return false;
    }
    pickPayee(parsed.pa, parsed.pn, parsed.am);
    return true;
  }

  function handleManual(e: React.FormEvent) {
    e.preventDefault();
    const id = manualVpa.trim();
    if (isValidVpa(id)) pickPayee(id, null);
    else toast({ title: "Check the UPI ID", description: "It should look like name@bank.", variant: "error" });
  }

  function handlePay(e: React.FormEvent) {
    e.preventDefault();
    const value = Number(amount);
    if (!(value > 0)) return;
    const what = description.trim() || payeeName || "UPI payment";

    startTransition(async () => {
      try {
        // Saved first, so it's still here when you come back from the UPI app.
        await createPendingPayment({
          amount: value,
          description: what,
          payeeVpa: vpa,
          payeeName: payeeName || undefined,
          categoryId: categoryId || undefined,
          tagId: tagId || undefined,
          note: note.trim() || undefined,
          paymentMethod: "UPI",
        });
      } catch {
        toastFailed("save the payment");
        return;
      }
      onDone();
      toast({ title: "Opening your UPI app", description: "Come back and tap Paid in the bell once it goes through.", variant: "info" });
      // The generic link lets the phone offer every UPI app. App-specific ones are unreliable.
      window.location.href = buildUpiUrl("any", { pa: vpa, pn: payeeName || undefined, am: value, tn: what, tr: `PL${Date.now()}` });
    });
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle className="flex items-center gap-1">
          {step !== "choose" && (
            <button type="button" aria-label="Back" onClick={() => setStep("choose")} className="-ml-2 rounded-lg p-2 text-gray-500 hover:bg-gray-100">
              <ArrowLeft size={18} />
            </button>
          )}
          {TITLES[step]}
        </DialogTitle>
        <DialogDescription className="sr-only">Pay someone with UPI and save it as an expense.</DialogDescription>
      </DialogHeader>

      {step === "choose" && (
        <div className="space-y-5">
          <Button type="button" className="w-full" onClick={() => setStep("scan")}>
            <QrCode size={18} /> Scan a QR code
          </Button>

          {recentPayees.length > 0 && (
            <div className="space-y-2">
              <p className="text-sm font-medium text-gray-700">Paid recently</p>
              <div className="flex flex-wrap gap-2">
                {recentPayees.map((p) => (
                  <button
                    key={p.vpa} type="button" onClick={() => pickPayee(p.vpa, p.name)}
                    className="inline-flex min-h-9 max-w-full items-center gap-1.5 rounded-full border border-gray-200 bg-gray-50 px-3 text-sm text-gray-800 hover:border-indigo-300 hover:bg-indigo-50"
                  >
                    <Wallet size={13} className="flex-shrink-0 text-indigo-600" />
                    <span className="truncate">{p.name || p.vpa}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <form onSubmit={handleManual}>
            <Field label="Or type a UPI ID" htmlFor="vpa">
              <div className="flex gap-2">
                <Input
                  id="vpa" placeholder="name@bank" value={manualVpa} inputMode="email" required
                  autoCapitalize="none" autoCorrect="off" spellCheck={false} onChange={(e) => setManualVpa(e.target.value)}
                />
                <Button type="submit" variant="secondary">Continue</Button>
              </div>
            </Field>
          </form>
        </div>
      )}

      {step === "scan" && <QrScanner onResult={handleScan} />}

      {step === "details" && (
        <form onSubmit={handlePay} className="space-y-4">
          <div className="rounded-lg bg-indigo-50 px-3 py-2 [overflow-wrap:anywhere]">
            <p className="text-xs text-gray-600">Paying</p>
            <p className="text-sm font-semibold text-gray-900">{payeeName || vpa}</p>
            {payeeName && <p className="text-xs text-gray-600">{vpa}</p>}
          </div>

          <Field label="Amount (₹)" htmlFor="pay-amount">
            <AmountInput id="pay-amount" value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus required />
          </Field>
          <Field label="Description" htmlFor="pay-desc">
            <Input id="pay-desc" placeholder="What is this for?" value={description} maxLength={80} onChange={(e) => setDescription(e.target.value)} />
          </Field>
          <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2">
            <Field label="Category" htmlFor="pay-category">
              <CategorySelect id="pay-category" categories={categories} value={categoryId} onChange={setCategoryId} />
            </Field>
            <Field label="Tag" htmlFor="pay-tag">
              <TagSelect id="pay-tag" tags={tags} value={tagId} onChange={setTagId} />
            </Field>
          </div>
          <Field label="Note" htmlFor="pay-note" optional>
            <Textarea id="pay-note" value={note} onChange={(e) => setNote(e.target.value)} rows={2} />
          </Field>

          <Button type="submit" className="w-full" disabled={isPending}>
            {isPending ? <Loader2 size={16} className="animate-spin" /> : <Wallet size={16} />}
            {Number(amount) > 0 ? `Pay ${formatCurrency(Number(amount))}` : "Pay"}
          </Button>
          <p className="text-center text-xs text-gray-600">
            <span className="hidden md:inline">This works on a phone with a UPI app. </span>
            Your UPI app opens next. When you&apos;re back, tap Paid in the bell.
          </p>
        </form>
      )}
    </>
  );
}
