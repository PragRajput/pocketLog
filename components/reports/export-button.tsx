"use client";

import { Button } from "@/components/ui/button";
import { dayKey } from "@/lib/dates";
import { Download } from "lucide-react";

interface Expense {
  amount: number;
  description: string;
  date: Date;
  note: string | null;
  paymentMethod: string | null;
  category: { name: string } | null;
  tag: { name: string } | null;
}

// Names can come from an SMS. A leading = + - or @ would run as a formula in Excel.
const cell = (value: string) => `"${(/^[=+\-@\t\r]/.test(value) ? `'${value}` : value).replace(/"/g, '""')}"`;

export function ExportButton({ expenses, month }: { expenses: Expense[]; month: string }) {
  function handleExport() {
    const rows = [
      ["Date", "Description", "Amount (₹)", "Category", "Tag", "Paid with", "Note"],
      ...expenses.map((e) => [
        dayKey(e.date).split("-").reverse().join("/"),
        e.description,
        e.amount.toFixed(2),
        e.category?.name ?? "",
        e.tag?.name ?? "",
        e.paymentMethod ?? "",
        e.note ?? "",
      ]),
    ];
    // Excel needs the leading mark to read ₹ and Indian languages correctly.
    const csv = "\uFEFF" + rows.map((r) => r.map(cell).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `pocketlog-${month.toLowerCase().replace(/ /g, "-")}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 60_000); // iPhones read it after the click returns
  }

  return (
    <Button variant="outline" onClick={handleExport} disabled={!expenses.length}>
      <Download size={15} /> Export
    </Button>
  );
}
