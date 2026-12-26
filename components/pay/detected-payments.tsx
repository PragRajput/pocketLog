"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { confirmDetectedPayment, dismissDetectedPayment, type DetectedPayment } from "@/lib/capture-actions";
import { formatCurrency } from "@/lib/utils";
import { toast } from "@/lib/toast";
import { Check, X, MessageSquareText } from "lucide-react";

interface Category { id: string; name: string }

export function DetectedPayments({ payments, categories }: { payments: DetectedPayment[]; categories: Category[] }) {
  const router = useRouter();

  // Coming back from a payment app: pick up whatever the bank SMS just added.
  useEffect(() => {
    const onVisible = () => { if (document.visibilityState === "visible") router.refresh(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [router]);

  if (payments.length === 0) return null;
  return (
    <Card className="mb-4 border-indigo-200 bg-indigo-50/40">
      <CardContent className="p-3 sm:p-4">
        <div className="flex items-center gap-2 mb-2">
          <MessageSquareText className="h-4 w-4 text-indigo-500" />
          <p className="text-sm font-semibold text-gray-700">
            Detected payments <span className="text-xs font-normal text-gray-400">({payments.length}) from bank SMS</span>
          </p>
        </div>
        <div className="space-y-2">
          {payments.map((p) => <DetectedRow key={p.id} payment={p} categories={categories} />)}
        </div>
      </CardContent>
    </Card>
  );
}

function DetectedRow({ payment: p, categories }: { payment: DetectedPayment; categories: Category[] }) {
  const [isPending, startTransition] = useTransition();
  const [description, setDescription] = useState(p.description);
  const [categoryId, setCategoryId] = useState(p.categoryId ?? "none");

  const run = (action: () => Promise<void>, title: string, variant: "success" | "info") =>
    startTransition(async () => {
      try {
        await action();
        toast({ title, description: formatCurrency(p.amount), variant });
      } catch {
        toast({ title: "Couldn't save that", description: "Please try again.", variant: "error" });
      }
    });

  return (
    <div className="rounded-lg bg-white px-3 py-2.5 border border-indigo-100 space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-bold text-gray-900 w-20">{formatCurrency(p.amount)}</span>
        <Input
          aria-label="Description" value={description} onChange={(e) => setDescription(e.target.value)}
          className="flex-1 min-w-[9rem]"
        />
        <Select value={categoryId} onValueChange={setCategoryId}>
          <SelectTrigger aria-label="Category" className="flex-1 min-w-[9rem] sm:flex-none sm:w-44"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="none">No category</SelectItem>
            {categories.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
          </SelectContent>
        </Select>
        <div className="flex items-center gap-1 ml-auto">
          <Button
            size="sm" className="gap-1" disabled={isPending}
            onClick={() => run(() => confirmDetectedPayment(p.id, { description, categoryId: categoryId === "none" ? null : categoryId }), "Expense logged", "success")}
          >
            <Check size={14} /> Log it
          </Button>
          <Button
            size="icon" variant="ghost" className="h-8 w-8 text-gray-400 hover:text-red-500" disabled={isPending}
            aria-label="Dismiss detected payment"
            onClick={() => run(() => dismissDetectedPayment(p.id), "Payment dismissed", "info")}
          >
            <X size={15} />
          </Button>
        </div>
      </div>
      {p.rawText && (
        <details className="text-xs text-gray-400">
          <summary className="cursor-pointer">{p.paymentMethod ? `${p.paymentMethod} · ` : ""}Original message</summary>
          <p className="mt-1 whitespace-pre-wrap break-words">{p.rawText}</p>
        </details>
      )}
    </div>
  );
}
