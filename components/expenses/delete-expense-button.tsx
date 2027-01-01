"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { deleteExpense } from "@/lib/actions";
import { toast, toastFailed } from "@/lib/toast";
import { formatCurrency } from "@/lib/utils";
import { Trash2 } from "lucide-react";

export function DeleteExpenseButton({ expense }: { expense: { id: string; description: string; amount: number } }) {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  function handleConfirm() {
    startTransition(async () => {
      try {
        await deleteExpense(expense.id);
        setOpen(false);
        toast({ title: "Expense deleted", variant: "info" });
      } catch {
        toastFailed("delete the expense");
      }
    });
  }

  return (
    <>
      <Button
        variant="ghost" size="icon" aria-label={`Delete ${expense.description}`}
        className="h-9 w-9 text-gray-500 hover:text-red-600" onClick={() => setOpen(true)}
      >
        <Trash2 size={15} />
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title="Delete this expense?"
        description={`${expense.description}, ${formatCurrency(expense.amount)}. You can't undo this.`}
        confirmLabel="Delete"
        onConfirm={handleConfirm}
        isPending={isPending}
      />
    </>
  );
}
