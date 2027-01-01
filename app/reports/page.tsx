import Link from "next/link";
import { getExpenses } from "@/lib/actions";
import { Header } from "@/components/layout/header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ColorLabel } from "@/components/ui/color-label";
import { ReportsCharts } from "@/components/dashboard/reports-charts";
import { ExportButton } from "@/components/reports/export-button";
import { MONTHS, currentMonth, dayKey, daysInMonth, shiftMonth, startOfMonth } from "@/lib/dates";
import { cn, formatCurrency, formatWhole } from "@/lib/utils";
import { ChevronLeft, ChevronRight } from "lucide-react";

interface Props { searchParams: Promise<{ month?: string }> }

const key = (m: { year: number; month: number }) => `${m.year}-${String(m.month).padStart(2, "0")}`;

export default async function ReportsPage({ searchParams }: Props) {
  const { month: asked } = await searchParams;
  const now = currentMonth();
  // "2026-05". Anything else, or a month that hasn't started, shows this month.
  const valid = typeof asked === "string" && /^20\d{2}-(0[1-9]|1[0-2])$/.test(asked) && asked <= key(now);
  const [year, month] = (valid ? asked : key(now)).split("-").map(Number);
  const isCurrent = key({ year, month }) === key(now);

  const expenses = await getExpenses({ from: startOfMonth(year, month), before: startOfMonth(year, month + 1) });
  const total = expenses.reduce((s, e) => s + e.amount, 0);

  const byCat = new Map<string, { id: string | null; name: string; color: string; amount: number; count: number }>();
  const byDay = new Map<number, number>();
  for (const e of expenses) {
    const cat = byCat.get(e.categoryId ?? "") ?? {
      id: e.categoryId, name: e.category?.name ?? "No category", color: e.category?.color ?? "#94a3b8", amount: 0, count: 0,
    };
    byCat.set(e.categoryId ?? "", { ...cat, amount: cat.amount + e.amount, count: cat.count + 1 });
    const day = Number(dayKey(e.date).slice(8));
    byDay.set(day, (byDay.get(day) ?? 0) + e.amount);
  }
  const categories = [...byCat.values()].sort((a, b) => b.amount - a.amount);

  const days = daysInMonth(year, month);
  const daily = Array.from({ length: days }, (_, i) => ({ day: String(i + 1), amount: byDay.get(i + 1) ?? 0 }));
  const label = `${MONTHS[month - 1]} ${year}`;
  const share = (amount: number) => {
    const pct = (amount / total) * 100;
    return pct < 1 ? "<1%" : `${Math.round(pct)}%`;
  };
  const step = "flex h-10 w-10 items-center justify-center rounded-lg text-gray-700 transition-colors hover:bg-gray-100";

  return (
    <div>
      <Header title="Reports" description="Where your money went each month." action={<ExportButton expenses={expenses} month={label} />} />

      <nav aria-label="Month" className="mb-4 flex items-center justify-between rounded-xl border border-gray-100 bg-white p-1.5 shadow-sm">
        <Link href={`/reports?month=${key(shiftMonth(year, month, -1))}`} aria-label="Previous month" className={step}><ChevronLeft size={20} /></Link>
        <span className="text-sm font-semibold text-gray-900">{label}</span>
        {isCurrent
          ? <span aria-hidden className={cn(step, "invisible")} />
          : <Link href={`/reports?month=${key(shiftMonth(year, month, 1))}`} aria-label="Next month" className={step}><ChevronRight size={20} /></Link>}
      </nav>

      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {[
          { title: "Spent", value: formatCurrency(total), wide: true },
          { title: "Expenses", value: String(expenses.length) },
          // The current month isn't over, so only count the days so far.
          { title: isCurrent ? "A day, so far" : "A day", value: formatWhole(total / (isCurrent ? now.day : days)) },
        ].map((s) => (
          <Card key={s.title} className={s.wide ? "col-span-2 sm:col-span-1" : ""}>
            <CardContent className="p-4 sm:p-5">
              <p className="text-xs text-gray-600">{s.title}</p>
              <p className={cn("mt-1 font-bold tabular-nums text-gray-900 md:text-xl lg:text-2xl", s.wide ? "text-2xl" : "text-lg")}>{s.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {expenses.length === 0 ? (
        <Card>
          <CardContent className="px-6 py-14 text-center">
            <p className="font-semibold text-gray-900">Nothing spent in {label}</p>
            <p className="mt-1 text-sm text-gray-600">Use the arrows to look at another month.</p>
          </CardContent>
        </Card>
      ) : (
        <>
          <Card className="mb-4">
            <CardHeader><CardTitle className="text-sm">Day by day</CardTitle></CardHeader>
            <CardContent><ReportsCharts daily={daily} month={MONTHS[month - 1].slice(0, 3)} /></CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-sm">By category</CardTitle></CardHeader>
            <CardContent>
              <ul className="space-y-4">
                {categories.map((c) => (
                  <li key={c.id ?? "none"}>
                    <div className="flex items-center justify-between gap-3 text-sm">
                      <span className="min-w-0 font-medium text-gray-900"><ColorLabel color={c.color}>{c.name}</ColorLabel></span>
                      <span className="flex-shrink-0 font-semibold tabular-nums text-gray-900">{formatCurrency(c.amount)}</span>
                    </div>
                    <div className="mt-1.5 h-1.5 rounded-full bg-gray-100">
                      <div className="h-full min-w-1 rounded-full" style={{ width: `${(c.amount / total) * 100}%`, backgroundColor: c.color }} />
                    </div>
                    <p className="mt-1 text-xs text-gray-600">{share(c.amount)} of spending, {c.count} {c.count === 1 ? "expense" : "expenses"}</p>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
