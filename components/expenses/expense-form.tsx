"use client";

import { useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Field, FormActions } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogTrigger,
} from "@/components/ui/dialog";
import { AmountInput } from "@/components/fields/amount-input";
import { CategorySelect, type CategoryOption } from "@/components/fields/category-select";
import { PaymentMethodFields } from "@/components/fields/payment-method-fields";
import { TagSelect, type TagOption } from "@/components/fields/tag-select";
import { createExpense, updateExpense } from "@/lib/actions";
import { dayKey, fromDayKey } from "@/lib/dates";
import { toast, toastFailed } from "@/lib/toast";
import { formatCurrency } from "@/lib/utils";
import { Loader2, Plus, Pencil } from "lucide-react";

interface Expense {
  id: string; amount: number; description: string; date: Date;
  categoryId: string | null; tagId: string | null; note: string | null;
  paymentMethod: string | null;
}

interface FieldsProps {
  categories: CategoryOption[];
  tags: TagOption[];
  expense?: Expense;
  onDone: () => void;
}

// Mounted only while the pop-up is open, so it always starts from the saved values.
function ExpenseFields({ categories, tags, expense, onDone }: FieldsProps) {
  const [isPending, startTransition] = useTransition();
  const originalDay = dayKey(expense?.date);

  const [amount, setAmount] = useState(expense ? String(expense.amount) : "");
  const [description, setDescription] = useState(expense?.description ?? "");
  const [day, setDay] = useState(originalDay);
  const [categoryId, setCategoryId] = useState(expense?.categoryId ?? "");
  const [tagId, setTagId] = useState(expense?.tagId ?? "");
  const [note, setNote] = useState(expense?.note ?? "");
  const [paymentMethod, setPaymentMethod] = useState(expense?.paymentMethod ?? "");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const data = {
      amount: Number(amount),
      description: description.trim(),
      categoryId: categoryId || null,
      tagId: tagId || null,
      note: note.trim() || null,
      paymentMethod: paymentMethod || null,
    };
    if (!(data.amount > 0) || !data.description) return;

    startTransition(async () => {
      try {
        if (expense) {
          // Leaving the date alone keeps the time a bank SMS arrived.
          await updateExpense(expense.id, day === originalDay ? data : { ...data, date: fromDayKey(day) });
          toast({ title: "Expense updated", variant: "success" });
        } else {
          await createExpense({ ...data, date: fromDayKey(day) });
          toast({ title: "Expense added", description: formatCurrency(data.amount), variant: "success" });
        }
        onDone();
      } catch {
        toastFailed("save the expense");
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="mt-2 space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <Field label="Amount (₹)" htmlFor="amount">
          <AmountInput id="amount" value={amount} onChange={(e) => setAmount(e.target.value)} required />
        </Field>
        <Field label="Date" htmlFor="date">
          <Input id="date" type="date" value={day} onChange={(e) => setDay(e.target.value)} required />
        </Field>
      </div>

      <Field label="Description" htmlFor="description">
        <Input
          id="description" placeholder="Groceries, auto, dinner…" value={description} maxLength={120}
          pattern=".*\S.*" title="Say what it was for" onChange={(e) => setDescription(e.target.value)} required
        />
      </Field>

      <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2">
        <Field label="Category" htmlFor="category">
          <CategorySelect id="category" categories={categories} value={categoryId} onChange={setCategoryId} />
        </Field>
        <Field label="Tag" htmlFor="tag">
          <TagSelect id="tag" tags={tags} value={tagId} onChange={setTagId} />
        </Field>
      </div>

      <PaymentMethodFields id="method" value={paymentMethod} onChange={setPaymentMethod} />

      <Field label="Note" htmlFor="note" optional>
        <Textarea id="note" value={note} onChange={(e) => setNote(e.target.value)} rows={2} />
      </Field>

      <FormActions>
        <Button type="button" variant="outline" onClick={onDone}>Cancel</Button>
        <Button type="submit" disabled={isPending}>
          {isPending && <Loader2 size={15} className="animate-spin" />}
          {expense ? "Save changes" : "Add expense"}
        </Button>
      </FormActions>
    </form>
  );
}

interface ExpenseFormProps {
  categories: CategoryOption[];
  tags: TagOption[];
  expense?: Expense;
  trigger?: React.ReactNode;
}

export function ExpenseForm({ categories, tags, expense, trigger }: ExpenseFormProps) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [open, setOpen] = useState(false);
  // The search box (⌘K) opens this form through the address: /expenses?add=1
  const asked = !expense && params.get("add") === "1";

  function change(next: boolean) {
    setOpen(next);
    if (!next && asked) {
      const rest = new URLSearchParams(params);
      rest.delete("add");
      router.replace(rest.size ? `${pathname}?${rest}` : pathname, { scroll: false });
    }
  }

  return (
    <Dialog open={open || asked} onOpenChange={change}>
      <DialogTrigger asChild>
        {trigger ?? <Button><Plus size={16} /> Add expense</Button>}
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{expense ? "Edit expense" : "Add expense"}</DialogTitle>
          <DialogDescription className="sr-only">Amount, date and other details.</DialogDescription>
        </DialogHeader>
        <ExpenseFields categories={categories} tags={tags} expense={expense} onDone={() => change(false)} />
      </DialogContent>
    </Dialog>
  );
}

export function EditExpenseButton({ expense, categories, tags }: {
  expense: Expense; categories: CategoryOption[]; tags: TagOption[];
}) {
  return (
    <ExpenseForm
      expense={expense} categories={categories} tags={tags}
      trigger={
        <Button variant="ghost" size="icon" aria-label={`Edit ${expense.description}`} className="h-9 w-9 text-gray-500 hover:text-indigo-600">
          <Pencil size={15} />
        </Button>
      }
    />
  );
}
