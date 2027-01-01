"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Field, FormActions } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogTrigger } from "@/components/ui/dialog";
import { AmountInput } from "@/components/fields/amount-input";
import { createEMI, updateEMI } from "@/lib/emi-actions";
import { MONTHS, MONTHS_SHORT, currentMonth, shiftMonth } from "@/lib/dates";
import { toast, toastFailed } from "@/lib/toast";
import { formatCurrency } from "@/lib/utils";
import { Plus, Pencil, ChevronDown, Loader2 } from "lucide-react";

interface EMI {
  id: string; name: string; lender: string | null; amount: number;
  tenure: number; startMonth: number; startYear: number;
  processingFee: number | null; gstOnFee: number | null;
  otherCharges: number | null; otherChargesNote: string | null;
  note: string | null;
}

const text = (value: number | null | undefined) => (value ? String(value) : "");

// Mounted only while the pop-up is open, so it always starts from the saved values.
function EMIFields({ emi, onDone }: { emi?: EMI; onDone: () => void }) {
  const now = currentMonth();
  const [isPending, startTransition] = useTransition();
  const [showFees, setShowFees] = useState(!!(emi?.processingFee || emi?.gstOnFee || emi?.otherCharges));

  const [name, setName] = useState(emi?.name ?? "");
  const [lender, setLender] = useState(emi?.lender ?? "");
  const [amount, setAmount] = useState(text(emi?.amount));
  const [tenure, setTenure] = useState(text(emi?.tenure));
  const [startMonth, setStartMonth] = useState(String(emi?.startMonth ?? now.month));
  const [startYear, setStartYear] = useState(String(emi?.startYear ?? now.year));
  const [note, setNote] = useState(emi?.note ?? "");
  const [processingFee, setProcessingFee] = useState(text(emi?.processingFee));
  const [gstOnFee, setGstOnFee] = useState(text(emi?.gstOnFee));
  const [otherCharges, setOtherCharges] = useState(text(emi?.otherCharges));
  const [otherChargesNote, setOtherChargesNote] = useState(emi?.otherChargesNote ?? "");
  const [alreadyPaid, setAlreadyPaid] = useState("");

  // Home loans run for decades, so go back as far as the longest one.
  const firstYear = Math.min(now.year - 30, Number(startYear));
  const years = Array.from({ length: now.year + 2 - firstYear + 1 }, (_, i) => now.year + 2 - i);

  const months = Math.floor(Number(tenure)) || 0;
  const monthName = (offset: number) => {
    const m = shiftMonth(Number(startYear), Number(startMonth), offset);
    return `${MONTHS_SHORT[m.month - 1]} ${m.year}`;
  };
  const loan = Number(amount) * months;
  const fees = Number(processingFee) + Number(gstOnFee) + Number(otherCharges);
  const paid = Math.min(Math.floor(Number(alreadyPaid)) || 0, months);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !(Number(amount) > 0) || !months) return;
    const data = {
      name: name.trim(), lender: lender.trim() || null,
      amount: Number(amount), tenure: months,
      startMonth: Number(startMonth), startYear: Number(startYear),
      processingFee: Number(processingFee) || null,
      gstOnFee: Number(gstOnFee) || null,
      otherCharges: Number(otherCharges) || null,
      otherChargesNote: otherChargesNote.trim() || null,
      note: note.trim() || null,
    };
    startTransition(async () => {
      try {
        if (emi) await updateEMI(emi.id, data);
        else await createEMI({ ...data, alreadyPaid: paid || undefined });
        toast({ title: emi ? "EMI updated" : "EMI added", description: `${formatCurrency(data.amount)} a month`, variant: "success" });
        onDone();
      } catch {
        toastFailed("save the EMI");
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="mt-2 space-y-4">
      <Field label="Name" htmlFor="emi-name">
        <Input id="emi-name" placeholder="Car loan" value={name} maxLength={80} pattern=".*\S.*" title="Give the EMI a name" onChange={(e) => setName(e.target.value)} required />
      </Field>

      <div className="grid grid-cols-2 gap-3">
        <Field label="Monthly amount (₹)" htmlFor="emi-amount">
          <AmountInput id="emi-amount" value={amount} onChange={(e) => setAmount(e.target.value)} required />
        </Field>
        <Field label="Months" htmlFor="emi-tenure">
          <Input id="emi-tenure" type="number" inputMode="numeric" placeholder="24" min="1" max="480" step="1" value={tenure} onChange={(e) => setTenure(e.target.value)} required />
        </Field>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Field label="First month" htmlFor="emi-month">
          <Select value={startMonth} onValueChange={setStartMonth}>
            <SelectTrigger id="emi-month"><SelectValue /></SelectTrigger>
            <SelectContent>
              {MONTHS.map((m, i) => <SelectItem key={m} value={String(i + 1)}>{m}</SelectItem>)}
            </SelectContent>
          </Select>
        </Field>
        <Field label="Year" htmlFor="emi-year">
          <Select value={startYear} onValueChange={setStartYear}>
            <SelectTrigger id="emi-year"><SelectValue /></SelectTrigger>
            <SelectContent>
              {years.map((y) => <SelectItem key={y} value={String(y)}>{y}</SelectItem>)}
            </SelectContent>
          </Select>
        </Field>
      </div>

      <Field label="Bank or lender" htmlFor="emi-lender" optional>
        <Input id="emi-lender" placeholder="HDFC" value={lender} maxLength={80} onChange={(e) => setLender(e.target.value)} />
      </Field>

      {!emi && (
        <Field label="Installments already paid" htmlFor="emi-paid" optional>
          <Input
            id="emi-paid" type="number" inputMode="numeric" placeholder="0" min="0" max={months || undefined} step="1"
            value={alreadyPaid} onChange={(e) => setAlreadyPaid(e.target.value)}
          />
          {paid > 0 && (
            <p className="text-xs text-emerald-700">
              {paid === 1 ? `Marks ${monthName(0)} as paid.` : `Marks ${monthName(0)} to ${monthName(paid - 1)} as paid.`}
            </p>
          )}
        </Field>
      )}

      <div className="overflow-hidden rounded-xl border border-gray-200">
        <button
          type="button" onClick={() => setShowFees((v) => !v)} aria-expanded={showFees}
          className="flex min-h-11 w-full items-center justify-between gap-2 bg-gray-50 px-4 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-100"
        >
          <span>Fees and charges {fees > 0 && <span className="text-gray-600">· {formatCurrency(fees)}</span>}</span>
          <ChevronDown size={16} className={`flex-shrink-0 text-gray-500 transition-transform ${showFees ? "rotate-180" : ""}`} />
        </button>
        {showFees && (
          <div className="grid grid-cols-2 gap-3 p-4">
            <Field label="Processing fee (₹)" htmlFor="emi-fee">
              <AmountInput id="emi-fee" allowZero value={processingFee} onChange={(e) => setProcessingFee(e.target.value)} />
            </Field>
            <Field label="GST on fee (₹)" htmlFor="emi-gst">
              <AmountInput id="emi-gst" allowZero value={gstOnFee} onChange={(e) => setGstOnFee(e.target.value)} />
            </Field>
            <Field label="Other (₹)" htmlFor="emi-other">
              <AmountInput id="emi-other" allowZero value={otherCharges} onChange={(e) => setOtherCharges(e.target.value)} />
            </Field>
            <Field label="What for?" htmlFor="emi-other-note">
              <Input id="emi-other-note" placeholder="Insurance" value={otherChargesNote} maxLength={60} onChange={(e) => setOtherChargesNote(e.target.value)} />
            </Field>
          </div>
        )}
      </div>

      {loan > 0 && (
        <dl className="space-y-1 rounded-xl bg-gray-50 px-4 py-3 text-sm text-gray-700">
          <div className="flex justify-between gap-3"><dt>All installments</dt><dd className="tabular-nums">{formatCurrency(loan)}</dd></div>
          {fees > 0 && <div className="flex justify-between gap-3"><dt>Fees</dt><dd className="tabular-nums">{formatCurrency(fees)}</dd></div>}
          <div className="flex justify-between gap-3 font-semibold text-gray-900"><dt>You pay in total</dt><dd className="tabular-nums">{formatCurrency(loan + fees)}</dd></div>
          <div className="flex justify-between gap-3"><dt>Last installment</dt><dd>{monthName(months - 1)}</dd></div>
        </dl>
      )}

      <Field label="Note" htmlFor="emi-note" optional>
        <Textarea id="emi-note" placeholder="Loan account number" value={note} onChange={(e) => setNote(e.target.value)} rows={2} />
      </Field>

      <FormActions>
        <Button type="button" variant="outline" onClick={onDone}>Cancel</Button>
        <Button type="submit" disabled={isPending}>
          {isPending && <Loader2 size={15} className="animate-spin" />}
          {emi ? "Save changes" : "Add EMI"}
        </Button>
      </FormActions>
    </form>
  );
}

export function EMIForm({ emi, trigger }: { emi?: EMI; trigger?: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger ?? <Button><Plus size={16} /> Add EMI</Button>}</DialogTrigger>
      <DialogContent className="sm:max-h-[90dvh] sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{emi ? "Edit EMI" : "Add EMI"}</DialogTitle>
          <DialogDescription className="sr-only">Amount, number of months and fees.</DialogDescription>
        </DialogHeader>
        <EMIFields emi={emi} onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

export function EditEMIButton({ emi }: { emi: EMI }) {
  return (
    <EMIForm emi={emi} trigger={
      <Button variant="ghost" size="icon" title="Edit" aria-label={`Edit ${emi.name}`} className="h-9 w-9 text-gray-500 hover:text-indigo-600">
        <Pencil size={15} />
      </Button>
    } />
  );
}
