export const dynamic = 'force-dynamic';

import { getDashboardStats, getCategories, getTags, getRecentPayees } from "@/lib/actions";
import { getActiveEMIs } from "@/lib/emi-actions";
import { Header } from "@/components/layout/header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { SpendingChart } from "@/components/dashboard/spending-chart";
import { ExpenseForm } from "@/components/expenses/expense-form";
import { UpiPayDialog } from "@/components/pay/upi-pay-dialog";
import { ScanPayFab } from "@/components/pay/scan-pay-fab";
import { ReviewBanner } from "@/components/pay/review-center";
import { MarkPaidButton } from "@/components/emis/emi-actions-buttons";
import { ColorLabel, Initial, TagChip } from "@/components/ui/color-label";
import { MONTHS, currentMonth } from "@/lib/dates";
import { formatCurrency, formatDate, formatWhole, getInstallmentNo, isEMIActiveForMonth } from "@/lib/utils";
import { TrendingUp, ReceiptText, Coins, PieChart } from "lucide-react";
import Link from "next/link";

export default async function DashboardPage() {
  const [stats, categories, tags, activeEMIs, recentPayees] = await Promise.all([
    getDashboardStats(),
    getCategories(),
    getTags(),
    getActiveEMIs(),
    getRecentPayees(),
  ]);

  const { month: curMonth, year: curYear } = currentMonth();
  const monthName = MONTHS[curMonth - 1];

  const dueEMIs = activeEMIs.filter(e => isEMIActiveForMonth(e, curMonth, curYear));
  const unpaidEMIs = dueEMIs.filter(e => !e.payments.some(p => p.month === curMonth && p.year === curYear));

  const topCategory = stats.topCategories[0];
  const maxCategoryTotal = Math.max(...stats.topCategories.map(c => c.total), 1);

  const statsCards = [
    { title: "Spent this month", value: formatWhole(stats.totalThisMonth), sub: monthName, icon: TrendingUp, color: "text-indigo-600", bg: "bg-indigo-50" },
    { title: "Top category", value: topCategory?.name ?? "None yet", sub: topCategory ? `${formatWhole(topCategory.total)} in ${monthName}` : monthName, icon: PieChart, color: "text-amber-700", bg: "bg-amber-50" },
    { title: "Expenses logged", value: stats.totalExpenses.toLocaleString("en-IN"), sub: "Since you started", icon: ReceiptText, color: "text-violet-600", bg: "bg-violet-50" },
    { title: "Average expense", value: formatWhole(stats.avgExpense), sub: "Since you started", icon: Coins, color: "text-emerald-700", bg: "bg-emerald-50" },
  ];

  return (
    <div>
      <Header
        title="Dashboard"
        description={`${monthName} ${curYear}`}
        action={
          <>
            <div className="hidden md:block">
              <UpiPayDialog categories={categories} tags={tags} recentPayees={recentPayees} />
            </div>
            <ExpenseForm categories={categories} tags={tags} />
          </>
        }
      />

      <ReviewBanner />

      {/* Stats */}
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {statsCards.map((s) => (
          <Card key={s.title}>
            <CardContent className="p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <p className="min-w-0 text-xs font-medium text-gray-600">{s.title}</p>
                <div className={`${s.bg} flex-shrink-0 rounded-lg p-2 sm:p-2.5`}>
                  <s.icon className={`${s.color} h-4 w-4 sm:h-5 sm:w-5`} />
                </div>
              </div>
              <p className="mt-2 break-words text-lg font-bold leading-tight text-gray-900 sm:text-2xl md:text-xl xl:text-2xl">{s.value}</p>
              <p className="mt-1 text-xs text-gray-600">{s.sub}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Charts */}
      <div className="mb-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-sm">Last 6 months</CardTitle>
          </CardHeader>
          <CardContent>
            <SpendingChart data={stats.monthlyTrend} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Top categories in {monthName}</CardTitle>
          </CardHeader>
          <CardContent>
            {stats.topCategories.length === 0 ? (
              <p className="py-4 text-center text-sm text-gray-600">Nothing spent in {monthName} yet.</p>
            ) : (
              <div className="space-y-3">
                {stats.topCategories.map((c) => {
                  const pct = Math.round((c.total / maxCategoryTotal) * 100);
                  return (
                    <div key={c.name}>
                      <div className="flex items-center justify-between mb-1">
                        <span className="min-w-0 text-sm font-medium text-gray-800"><ColorLabel color={c.color}>{c.name}</ColorLabel></span>
                        <span className="text-sm font-semibold text-gray-900 flex-shrink-0 ml-2">
                          {formatCurrency(c.total)}
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-gray-100">
                        <div
                          className="h-1.5 rounded-full transition-all"
                          style={{ width: `${pct}%`, backgroundColor: c.color }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {dueEMIs.length > 0 && (
        <Card className="mb-4">
          <CardHeader className="pb-1">
            <div className="flex items-center justify-between gap-3">
              <CardTitle className="text-sm">
                EMIs for {monthName}
                <span className="font-normal text-gray-600">{unpaidEMIs.length ? `, ${unpaidEMIs.length} to pay` : ", all paid"}</span>
              </CardTitle>
              <Link href="/emis" className="-my-2 flex-shrink-0 py-2 text-sm font-medium text-indigo-600 hover:underline">All EMIs</Link>
            </div>
          </CardHeader>
          <CardContent>
            <ul className="divide-y divide-gray-100">
              {dueEMIs.map((emi) => {
                const installmentNo = getInstallmentNo(emi, curMonth, curYear);
                const paid = emi.payments.some((p) => p.month === curMonth && p.year === curYear);
                return (
                  <li key={emi.id} className="flex items-center justify-between gap-3 py-3 last:pb-0">
                    <div className="min-w-0">
                      <p className="break-words text-sm font-medium text-gray-900">{emi.name}</p>
                      <p className="mt-0.5 text-xs text-gray-600">
                        <span className="font-semibold text-gray-900">{formatCurrency(emi.amount)}</span>, {paid ? "paid" : `installment ${installmentNo} of ${emi.tenure}`}
                      </p>
                    </div>
                    <MarkPaidButton emiId={emi.id} month={curMonth} year={curYear} installmentNo={installmentNo} paid={paid} />
                  </li>
                );
              })}
            </ul>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="pb-1">
          <div className="flex items-center justify-between gap-3">
            <CardTitle className="text-sm">Recent expenses</CardTitle>
            <Link href="/expenses" className="-my-2 py-2 text-sm font-medium text-indigo-600 hover:underline">All expenses</Link>
          </div>
        </CardHeader>
        <CardContent>
          {stats.recentExpenses.length === 0 && (
            <p className="py-2 text-sm text-gray-600">Nothing here yet. Add an expense to get started.</p>
          )}
          <ul className="divide-y divide-gray-100">
            {stats.recentExpenses.map((e) => (
              <li key={e.id} className="flex items-center gap-3 py-3 last:pb-0">
                <Initial text={e.description} color={e.category?.color} className="h-9 w-9" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-gray-900">{e.description}</p>
                  <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                    <span className="text-xs text-gray-600">{formatDate(e.date)}</span>
                    {e.category && <Badge variant="secondary" className="px-2 text-[11px]">{e.category.name}</Badge>}
                    {e.tag && <TagChip name={e.tag.name} color={e.tag.color} />}
                  </div>
                </div>
                <span className="flex-shrink-0 text-sm font-bold tabular-nums text-gray-900">{formatCurrency(e.amount)}</span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <ScanPayFab categories={categories} tags={tags} recentPayees={recentPayees} />
    </div>
  );
}
