"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { confirmDetectedPayment, dismissDetectedPayment, type DetectedPayment } from "@/lib/capture-actions";
import { formatCurrency } from "@/lib/utils";
import { toast } from "@/lib/toast";
import { Check, ChevronDown, Loader2, Pencil } from "lucide-react";

interface Category { id: string; name: string; color: string }

const NO_CATEGORY_COLOR = "#94a3b8";
// What the server calls a payment when the SMS names nobody.
const UNNAMED = "Bank payment";

function formatWhen(value: Date) {
  const tz = { timeZone: "Asia/Kolkata" } as const;
  const day = (d: Date) => d.toLocaleDateString("en-CA", tz);
  const at = new Date(value), now = new Date();
  const time = at.toLocaleTimeString("en-IN", { ...tz, hour: "numeric", minute: "2-digit" }).toUpperCase();
  if (day(at) === day(now)) return `Today, ${time}`;
  if (day(at) === day(new Date(now.getTime() - 86_400_000))) return `Yesterday, ${time}`;
  return `${at.toLocaleDateString("en-IN", { ...tz, day: "numeric", month: "short" })}, ${time}`;
}

export function DetectedItem({ payment: p, categories }: { payment: DetectedPayment; categories: Category[] }) {
  const [isPending, startTransition] = useTransition();
  const [action, setAction] = useState<"log" | "dismiss" | null>(null);
  const [description, setDescription] = useState(p.description === UNNAMED ? "" : p.description);
  const [categoryId, setCategoryId] = useState(p.categoryId ?? "none");
  const color = categories.find((c) => c.id === categoryId)?.color ?? NO_CATEGORY_COLOR;

  function run(kind: "log" | "dismiss") {
    setAction(kind);
    startTransition(async () => {
      try {
        if (kind === "log") await confirmDetectedPayment(p.id, { description, categoryId: categoryId === "none" ? null : categoryId });
        else await dismissDetectedPayment(p.id);
        toast({
          title: kind === "log" ? "Expense logged" : "Payment dismissed",
          description: formatCurrency(p.amount),
          variant: kind === "log" ? "success" : "info",
        });
      } catch {
        toast({ title: "Couldn't save that", description: "Please try again.", variant: "error" });
      }
    });
  }

  return (
    <article className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
      <div className="flex items-start gap-3">
        <span
          aria-hidden
          className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full text-base font-bold uppercase transition-colors"
          style={{ backgroundColor: `${color}22`, color }}
        >
          {description.trim().charAt(0) || "₹"}
        </span>
        <div className="min-w-0 flex-1">
          <label className="flex items-center gap-1.5 border-b border-dashed border-gray-300 focus-within:border-solid focus-within:border-indigo-500">
            <input
              aria-label="Description" value={description} onChange={(e) => setDescription(e.target.value)}
              placeholder="What was this for?" disabled={isPending} enterKeyHint="done"
              className="w-full min-w-0 text-ellipsis bg-transparent pb-0.5 text-base font-semibold text-gray-900 placeholder:font-normal placeholder:text-gray-400 focus:outline-none"
            />
            <Pencil className="h-3.5 w-3.5 flex-shrink-0 text-gray-400" />
          </label>
          <p className="mt-1.5 text-xs text-gray-500" suppressHydrationWarning>
            {p.paymentMethod ? `${p.paymentMethod} · ` : ""}{formatWhen(p.createdAt)}
          </p>
        </div>
        <p className="flex-shrink-0 text-xl font-bold tabular-nums text-gray-900">{formatCurrency(p.amount)}</p>
      </div>

      <div className="mt-4 space-y-3">
        <Select value={categoryId} onValueChange={setCategoryId} disabled={isPending}>
          <SelectTrigger aria-label="Category" className="h-11 w-full md:h-9"><SelectValue /></SelectTrigger>
          <SelectContent>
            {[{ id: "none", name: "No category", color: NO_CATEGORY_COLOR }, ...categories].map((c) => (
              <SelectItem key={c.id} value={c.id}>
                <span className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 flex-shrink-0 rounded-full" style={{ backgroundColor: c.color }} />
                  {c.name}
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="flex gap-2">
          <Button
            variant="outline" className="h-11 flex-1 md:h-9" disabled={isPending}
            aria-label="Dismiss detected payment" onClick={() => run("dismiss")}
          >
            {isPending && action === "dismiss" && <Loader2 size={15} className="animate-spin" />} Dismiss
          </Button>
          <Button className="h-11 flex-[2] md:h-9" disabled={isPending} onClick={() => run("log")}>
            {isPending && action === "log" ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />} Log it
          </Button>
        </div>
      </div>

      {p.rawText && (
        <details className="group mt-3 text-xs text-gray-500">
          <summary className="flex w-fit cursor-pointer list-none items-center gap-1 py-1 [&::-webkit-details-marker]:hidden">
            View bank SMS <ChevronDown className="h-3.5 w-3.5 transition-transform group-open:rotate-180" />
          </summary>
          <p className="mt-1 whitespace-pre-wrap break-words rounded-lg bg-gray-50 p-3 text-gray-600">{p.rawText}</p>
        </details>
      )}
    </article>
  );
}
