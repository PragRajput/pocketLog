"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { confirmPendingPayment, deletePendingPayment, type PendingPayment } from "@/lib/actions";
import { formatCurrency } from "@/lib/utils";
import { toast } from "@/lib/toast";
import { Check, Clock, Loader2 } from "lucide-react";

export function PendingItem({ payment: p }: { payment: PendingPayment }) {
  const [isPending, startTransition] = useTransition();
  const [action, setAction] = useState<"paid" | "cancel" | null>(null);

  function run(kind: "paid" | "cancel") {
    setAction(kind);
    startTransition(async () => {
      try {
        if (kind === "paid") await confirmPendingPayment(p.id);
        else await deletePendingPayment(p.id);
        toast({
          title: kind === "paid" ? "Payment recorded" : "Pending payment removed",
          description: formatCurrency(p.amount),
          variant: kind === "paid" ? "success" : "info",
        });
      } catch {
        toast({ title: "Couldn't save that", description: "Please try again.", variant: "error" });
      }
    });
  }

  return (
    <article className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
      <div className="flex items-center gap-3">
        <span aria-hidden className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-600">
          <Clock className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-base font-semibold text-gray-900">{p.description}</p>
          <p className="truncate text-xs text-gray-500">Scan &amp; Pay{p.payeeName ?? p.payeeVpa ? ` · ${p.payeeName ?? p.payeeVpa}` : ""}</p>
        </div>
        <p className="flex-shrink-0 text-xl font-bold tabular-nums text-gray-900">{formatCurrency(p.amount)}</p>
      </div>
      <div className="mt-4 flex gap-2">
        <Button variant="outline" className="h-11 flex-1 md:h-9" disabled={isPending} aria-label="Cancel pending payment" onClick={() => run("cancel")}>
          {isPending && action === "cancel" && <Loader2 size={15} className="animate-spin" />} Not paid
        </Button>
        <Button className="h-11 flex-[2] md:h-9" disabled={isPending} onClick={() => run("paid")}>
          {isPending && action === "paid" ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />} Paid
        </Button>
      </div>
    </article>
  );
}
