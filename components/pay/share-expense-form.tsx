"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Field, FormActions } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { AmountInput } from "@/components/fields/amount-input";
import { CategorySelect, type CategoryOption } from "@/components/fields/category-select";
import { PaymentMethodFields } from "@/components/fields/payment-method-fields";
import { TagSelect, type TagOption } from "@/components/fields/tag-select";
import { createExpense } from "@/lib/actions";
import { dayKey, fromDayKey } from "@/lib/dates";
import { toast, toastFailed } from "@/lib/toast";
import { formatCurrency } from "@/lib/utils";
import { Loader2 } from "lucide-react";

interface Props {
  categories: CategoryOption[];
  tags: TagOption[];
  defaultAmount: string;
  defaultDescription: string;
  defaultPaymentMethod: string;
  rawText: string;
}

export function ShareExpenseForm({ categories, tags, defaultAmount, defaultDescription, defaultPaymentMethod, rawText }: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [amount, setAmount] = useState(defaultAmount);
  const [description, setDescription] = useState(defaultDescription);
  const [day, setDay] = useState(() => dayKey());
  const [categoryId, setCategoryId] = useState("");
  const [tagId, setTagId] = useState("");
  const [note, setNote] = useState("");
  const [paymentMethod, setPaymentMethod] = useState(defaultPaymentMethod);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const value = Number(amount);
    if (!(value > 0) || !description.trim()) return;
    startTransition(async () => {
      try {
        await createExpense({
          amount: value, description: description.trim(), date: fromDayKey(day),
          categoryId: categoryId || null, tagId: tagId || null,
          note: note.trim() || null, paymentMethod: paymentMethod || null,
        });
        toast({ title: "Expense added", description: formatCurrency(value), variant: "success" });
        router.push("/expenses");
      } catch {
        toastFailed("save the expense");
      }
    });
  }

  return (
    <Card className="max-w-lg">
      <CardContent className="p-4 sm:p-5">
        <form onSubmit={handleSubmit} className="space-y-4">
          {rawText && !defaultAmount && (
            <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
              There was no amount in that message. Type it in below.
            </p>
          )}

          <div className="grid grid-cols-2 gap-3">
            <Field label="Amount (₹)" htmlFor="s-amount">
              <AmountInput id="s-amount" value={amount} onChange={(e) => setAmount(e.target.value)} required autoFocus={!defaultAmount} />
            </Field>
            <Field label="Date" htmlFor="s-date">
              <Input id="s-date" type="date" value={day} onChange={(e) => setDay(e.target.value)} required suppressHydrationWarning />
            </Field>
          </div>

          <Field label="Description" htmlFor="s-desc">
            <Input
              id="s-desc" placeholder="What was this for?" value={description} maxLength={120}
              pattern=".*\S.*" title="Say what it was for" onChange={(e) => setDescription(e.target.value)} required
            />
          </Field>

          <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2">
            <Field label="Category" htmlFor="s-category">
              <CategorySelect id="s-category" categories={categories} value={categoryId} onChange={setCategoryId} />
            </Field>
            <Field label="Tag" htmlFor="s-tag">
              <TagSelect id="s-tag" tags={tags} value={tagId} onChange={setTagId} />
            </Field>
          </div>

          <PaymentMethodFields id="s-method" value={paymentMethod} onChange={setPaymentMethod} />

          <Field label="Note" htmlFor="s-note" optional>
            <Textarea id="s-note" value={note} onChange={(e) => setNote(e.target.value)} rows={2} />
          </Field>

          {rawText && (
            <details className="text-xs text-gray-600">
              <summary className="cursor-pointer py-1">Original message</summary>
              <p className="mt-1 whitespace-pre-wrap break-words rounded-lg bg-gray-50 p-3">{rawText}</p>
            </details>
          )}

          <FormActions>
            <Button type="button" variant="outline" onClick={() => router.push("/")}>Cancel</Button>
            <Button type="submit" disabled={isPending}>
              {isPending && <Loader2 size={15} className="animate-spin" />} Add expense
            </Button>
          </FormActions>
        </form>
      </CardContent>
    </Card>
  );
}
