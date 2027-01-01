"use client";

import { useId, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { ColorLabel, Initial } from "@/components/ui/color-label";
import { Input } from "@/components/ui/input";
import { AmountInput } from "@/components/fields/amount-input";
import { CategorySelect, type CategoryOption } from "@/components/fields/category-select";
import { PaymentMethodFields } from "@/components/fields/payment-method-fields";
import { TagSelect, type TagOption } from "@/components/fields/tag-select";
import { confirmDetectedPayment, dismissDetectedPayment, type DetectedPayment } from "@/lib/capture-actions";
import { dayKey, formatDate, formatWhen, fromDayKey } from "@/lib/dates";
import { isCardBill } from "@/lib/parse-payment";
import { cn, formatCurrency } from "@/lib/utils";
import { toast, toastFailed } from "@/lib/toast";
import { Check, ChevronDown, ChevronRight, Loader2 } from "lucide-react";

// What the server calls a payment when the SMS names nobody.
const UNNAMED = "Bank payment";

interface Props { payment: DetectedPayment; categories: CategoryOption[]; tags: TagOption[] }

/** One line in the bell's list. Tapping it opens the payment to log or dismiss. */
export function DetectedItem({ payment: p, categories, tags }: Props) {
  const [open, setOpen] = useState(false);
  const category = categories.find((c) => c.id === p.categoryId);

  return (
    <li>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <button type="button" className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-gray-50 focus-visible:bg-indigo-50 focus-visible:outline-none">
            <Initial text={p.description} color={category?.color} />
            <span className="min-w-0 flex-1">
              <span className="line-clamp-2 break-words text-sm font-medium text-gray-900">{p.description}</span>
              <span className="mt-0.5 block text-xs text-gray-600">{[p.paymentMethod, formatWhen(p.createdAt)].filter(Boolean).join(" · ")}</span>
              {category && <span className="mt-1 block text-xs text-gray-600"><ColorLabel color={category.color}>{category.name}</ColorLabel></span>}
              {p.rawText && isCardBill(p.rawText) && <span className="mt-1 block text-xs text-amber-800">Card bill?</span>}
            </span>
            <span className="flex-shrink-0 text-sm font-semibold tabular-nums text-gray-900">{formatCurrency(p.amount)}</span>
            <ChevronRight aria-hidden className="-mr-1 h-4 w-4 flex-shrink-0 text-gray-400" />
          </button>
        </DialogTrigger>
        <DialogContent
          className="focus:outline-none sm:max-w-md"
          // Focusing the first field would pop up the phone keyboard.
          onOpenAutoFocus={(e) => { e.preventDefault(); (e.currentTarget as HTMLElement).focus(); }}
        >
          <DetectedForm payment={p} categories={categories} tags={tags} />
        </DialogContent>
      </Dialog>
    </li>
  );
}

function DetectedForm({ payment: p, categories, tags }: Props) {
  const id = useId();
  const [isPending, startTransition] = useTransition();
  const [action, setAction] = useState<"log" | "dismiss" | null>(null);
  const [more, setMore] = useState(false);

  const originalDay = dayKey(p.createdAt);
  const [name, setName] = useState(p.description === UNNAMED ? "" : p.description);
  const [note, setNote] = useState("");
  const [categoryId, setCategoryId] = useState(p.categoryId ?? "");
  const [tagId, setTagId] = useState("");
  const [amount, setAmount] = useState(String(p.amount));
  const [day, setDay] = useState(originalDay);
  const [paymentMethod, setPaymentMethod] = useState(p.paymentMethod ?? "");

  const value = Number(amount);
  const valid = value > 0 && !!day;

  function run(kind: "log" | "dismiss") {
    setAction(kind);
    startTransition(async () => {
      try {
        if (kind === "log") {
          const named = !!name.trim();
          await confirmDetectedPayment(p.id, {
            // With no shop name, what it was for is the best name there is.
            amount: value, description: named ? name : note, note: (named && note.trim()) || null,
            categoryId: categoryId || null, tagId: tagId || null, paymentMethod: paymentMethod || null,
            date: day === originalDay ? undefined : fromDayKey(day),
          });
          toast({ title: "Expense logged", description: formatCurrency(value), variant: "success" });
        } else {
          await dismissDetectedPayment(p.id);
          toast({ title: "Payment dismissed", description: formatCurrency(p.amount), variant: "info" });
        }
      } catch {
        toastFailed();
      }
    });
  }

  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (valid && !isPending) run("log"); }}>
      <div className="flex items-center gap-3 pr-8">
        <Initial text={name} color={categories.find((c) => c.id === categoryId)?.color} className="h-11 w-11" />
        <div className="min-w-0">
          <DialogTitle className="pr-0 text-2xl font-bold tabular-nums leading-tight">
            <span className="sr-only">Log payment of </span>{formatCurrency(value > 0 ? value : 0)}
          </DialogTitle>
          <DialogDescription className="text-xs text-gray-600">
            {[paymentMethod, day === originalDay ? formatWhen(p.createdAt) : day && formatDate(fromDayKey(day))].filter(Boolean).join(" · ")}
          </DialogDescription>
        </div>
      </div>

      {p.rawText && isCardBill(p.rawText) && (
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
          This looks like a credit card bill. If you already logged what you bought with the card, dismiss it so it isn&apos;t counted twice.
        </p>
      )}

      <fieldset disabled={isPending} className="min-w-0 space-y-3">
        <Field label="Paid to" htmlFor={`${id}-name`}>
          <Input id={`${id}-name`} value={name} maxLength={120} placeholder="Shop or person" onChange={(e) => setName(e.target.value)} />
        </Field>
        <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2">
          <Field label="Category" htmlFor={`${id}-category`}>
            <CategorySelect id={`${id}-category`} categories={categories} value={categoryId} onChange={setCategoryId} disabled={isPending} />
          </Field>
          <Field label="Tag" htmlFor={`${id}-tag`}>
            <TagSelect id={`${id}-tag`} tags={tags} value={tagId} onChange={setTagId} disabled={isPending} />
          </Field>
        </div>
        <Field label="Description" htmlFor={`${id}-note`} optional>
          <Input id={`${id}-note`} value={note} maxLength={200} placeholder="What was it for?" onChange={(e) => setNote(e.target.value)} />
        </Field>

        <button
          type="button" aria-expanded={more} aria-controls={`${id}-more`} onClick={() => setMore((v) => !v)}
          className="flex items-center gap-1 py-1.5 text-sm font-medium text-indigo-600 hover:text-indigo-700"
        >
          Change amount, date or bank <ChevronDown className={cn("h-4 w-4 transition-transform", more && "rotate-180")} />
        </button>
        {more && (
          <div id={`${id}-more`} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Amount (₹)" htmlFor={`${id}-amount`}>
                <AmountInput id={`${id}-amount`} value={amount} onChange={(e) => setAmount(e.target.value)} />
              </Field>
              <Field label="Date" htmlFor={`${id}-date`}>
                <Input id={`${id}-date`} type="date" value={day} onChange={(e) => setDay(e.target.value)} />
              </Field>
            </div>
            <PaymentMethodFields id={`${id}-method`} value={paymentMethod} onChange={setPaymentMethod} disabled={isPending} />
          </div>
        )}
      </fieldset>

      <div className="flex gap-2">
        <Button type="button" variant="outline" className="flex-1" disabled={isPending} onClick={() => run("dismiss")}>
          {isPending && action === "dismiss" && <Loader2 size={15} className="animate-spin" />} Dismiss
        </Button>
        <Button type="submit" className="flex-[2]" disabled={isPending || !valid}>
          {isPending && action === "log" ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />} Log it
        </Button>
      </div>

      {p.rawText && (
        <details className="group text-xs text-gray-600">
          <summary className="flex w-fit cursor-pointer list-none items-center gap-1 py-1 [&::-webkit-details-marker]:hidden">
            View bank SMS <ChevronDown className="h-3.5 w-3.5 transition-transform group-open:rotate-180" />
          </summary>
          <p className="mt-1 whitespace-pre-wrap break-words rounded-lg bg-gray-50 p-3">{p.rawText}</p>
        </details>
      )}
    </form>
  );
}
