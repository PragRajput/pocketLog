"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { markEMIPaid, unmarkEMIPaid, closeEMI, reopenEMI, deleteEMI } from "@/lib/emi-actions";
import { MONTHS_SHORT, currentMonth } from "@/lib/dates";
import { toast, toastFailed } from "@/lib/toast";
import { cn, countMissed, getInstallmentNo } from "@/lib/utils";
import { Archive, Check, Loader2, RotateCcw, Trash2, Undo2 } from "lucide-react";

interface Named { id: string; name: string }

export function MarkPaidButton({ emiId, month, year, installmentNo, paid }: {
  emiId: string; month: number; year: number; installmentNo: number; paid: boolean;
}) {
  const [isPending, startTransition] = useTransition();

  function toggle() {
    startTransition(async () => {
      try {
        if (paid) await unmarkEMIPaid(emiId, month, year);
        else await markEMIPaid(emiId, month, year, installmentNo);
        toast({ title: paid ? "Marked as not paid" : "Marked as paid", description: `${MONTHS_SHORT[month - 1]} ${year}`, variant: paid ? "info" : "success" });
      } catch {
        toastFailed("update the EMI");
      }
    });
  }

  return paid ? (
    <Button variant="ghost" size="sm" onClick={toggle} disabled={isPending} className="flex-shrink-0 text-emerald-800 hover:bg-emerald-100 hover:text-emerald-900">
      {isPending ? <Loader2 size={14} className="animate-spin" /> : <Undo2 size={14} />} Undo
    </Button>
  ) : (
    <Button size="sm" onClick={toggle} disabled={isPending} className="flex-shrink-0">
      {isPending ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />} Mark paid
    </Button>
  );
}

interface HistoryProps {
  emi: {
    id: string; startMonth: number; startYear: number; tenure: number;
    payments: { month: number; year: number }[];
  };
}

/** Every month of the loan, by year. Tap a past month to mark it paid or not. */
export function EMIHistory({ emi }: HistoryProps) {
  const now = currentMonth();
  const [showAll, setShowAll] = useState(false);
  const [saving, setSaving] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  const paid = new Set(emi.payments.map((p) => `${p.year}-${p.month}`));
  const lastYear = emi.startYear + Math.floor((emi.startMonth - 1 + emi.tenure - 1) / 12);
  const years = Array.from({ length: lastYear - emi.startYear + 1 }, (_, i) => emi.startYear + i);

  const cells = (year: number) => MONTHS_SHORT.map((label, i) => {
    const month = i + 1, no = getInstallmentNo(emi, month, year), key = `${year}-${month}`;
    const time = (year - now.year) * 12 + month - now.month;
    return { key, label, month, no, inLoan: no >= 1 && no <= emi.tenure, paid: paid.has(key), future: time > 0, current: time === 0 };
  });

  // Normally just this year and any with something unpaid.
  const short = years.filter((y) => y === now.year || (y < now.year && cells(y).some((c) => c.inLoan && !c.paid)));
  const shown = showAll ? years : short.length ? short : [emi.startYear];

  function toggle(cell: ReturnType<typeof cells>[number], year: number) {
    setSaving(cell.key);
    startTransition(async () => {
      try {
        if (cell.paid) await unmarkEMIPaid(emi.id, cell.month, year);
        else await markEMIPaid(emi.id, cell.month, year, cell.no);
      } catch {
        toastFailed("update the EMI");
      }
      setSaving(null);
    });
  }

  const missed = countMissed(emi);

  return (
    <div className="mt-4 border-t border-gray-100 pt-3">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-sm font-medium text-gray-900">Payments</p>
        <p className="text-right text-xs text-gray-600">Tap a month to change it</p>
      </div>
      {missed > 0 && (
        <p className="mt-1 text-xs text-amber-800">
          {missed === 1 ? "1 earlier month isn't marked as paid." : `${missed} earlier months aren't marked as paid.`}
        </p>
      )}
      <div className="mt-3 space-y-3">
        {shown.map((year) => (
          <div key={year}>
            <p className="mb-1 text-xs text-gray-600">{year}</p>
            <div className="grid grid-cols-6 gap-1 sm:grid-cols-12">
              {cells(year).map((c) => c.inLoan ? (
                <button
                  key={c.key} type="button" disabled={(c.future && !c.paid) || saving !== null} onClick={() => toggle(c, year)}
                  aria-pressed={c.paid} aria-label={`${c.label} ${year}, ${c.paid ? "paid" : c.future ? "not due yet" : "not paid"}`}
                  className={cn(
                    "flex h-9 items-center justify-center rounded-md text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500",
                    c.paid ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-200"
                      : c.future ? "bg-gray-50 text-gray-500"
                      : "bg-amber-100 text-amber-900 hover:bg-amber-200",
                    c.current && "ring-1 ring-inset ring-indigo-500",
                  )}
                >
                  {saving === c.key ? <Loader2 size={13} className="animate-spin" /> : c.label}
                </button>
              ) : <span key={c.key} />)}
            </div>
          </div>
        ))}
      </div>
      {(showAll || shown.length < years.length) && (
        <button type="button" onClick={() => setShowAll((v) => !v)} className="mt-2 py-2 text-sm font-medium text-indigo-600 hover:underline">
          {showAll ? "Show less" : `Show all ${years.length} years`}
        </button>
      )}
    </div>
  );
}

export function CloseEMIButton({ emi }: { emi: Named }) {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  return (
    <>
      <Button
        variant="ghost" size="icon" title="Close early" aria-label={`Close ${emi.name}`}
        onClick={() => setOpen(true)} className="h-9 w-9 text-gray-500 hover:text-gray-900"
      >
        <Archive size={15} />
      </Button>
      <ConfirmDialog
        open={open} onOpenChange={setOpen} variant="default"
        title={`Close ${emi.name}?`}
        description="Use this when you've paid off the loan early. It stops counting towards your monthly total, and you can reopen it later."
        confirmLabel="Close EMI"
        onConfirm={() => startTransition(async () => {
          try {
            await closeEMI(emi.id);
            setOpen(false);
            toast({ title: "EMI closed", variant: "info" });
          } catch {
            toastFailed("update the EMI");
          }
        })}
        isPending={isPending}
      />
    </>
  );
}

export function ReopenEMIButton({ emi }: { emi: Named }) {
  const [isPending, startTransition] = useTransition();
  return (
    <Button
      variant="outline" size="sm" disabled={isPending} aria-label={`Reopen ${emi.name}`}
      onClick={() => startTransition(async () => {
        try {
          await reopenEMI(emi.id);
          toast({ title: "EMI reopened", variant: "success" });
        } catch {
          toastFailed("update the EMI");
        }
      })}
    >
      {isPending ? <Loader2 size={14} className="animate-spin" /> : <RotateCcw size={14} />} Reopen
    </Button>
  );
}

export function DeleteEMIButton({ emi }: { emi: Named }) {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  return (
    <>
      <Button
        variant="ghost" size="icon" title="Delete" aria-label={`Delete ${emi.name}`}
        onClick={() => setOpen(true)} className="h-9 w-9 text-gray-500 hover:text-red-600"
      >
        <Trash2 size={15} />
      </Button>
      <ConfirmDialog
        open={open} onOpenChange={setOpen}
        title={`Delete ${emi.name}?`}
        description="Its payment history goes too. You can't undo this."
        confirmLabel="Delete"
        onConfirm={() => startTransition(async () => {
          try {
            await deleteEMI(emi.id);
            setOpen(false);
            toast({ title: "EMI deleted", variant: "info" });
          } catch {
            toastFailed("delete the EMI");
          }
        })}
        isPending={isPending}
      />
    </>
  );
}
