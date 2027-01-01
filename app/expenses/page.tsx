import { getExpenses, getCategories, getTags, getRecentPayees } from "@/lib/actions";
import { Header } from "@/components/layout/header";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Initial, TagChip } from "@/components/ui/color-label";
import { ExpenseForm, EditExpenseButton } from "@/components/expenses/expense-form";
import { DeleteExpenseButton } from "@/components/expenses/delete-expense-button";
import { ExpenseFilters } from "@/components/expenses/expense-filters";
import { UpiPayDialog } from "@/components/pay/upi-pay-dialog";
import { ScanPayFab } from "@/components/pay/scan-pay-fab";
import { endOfDay, isDayKey, startOfDay } from "@/lib/dates";
import { formatCurrency, formatDate } from "@/lib/utils";

interface SearchParams {
  categoryId?: string;
  tagId?: string;
  tagMode?: string;
  search?: string;
  from?: string;
  to?: string;
}

interface Props { searchParams: Promise<SearchParams> }

export default async function ExpensesPage({ searchParams }: Props) {
  const sp = await searchParams;
  const [expenses, categories, tags, recentPayees] = await Promise.all([
    getExpenses({
      categoryId: sp.categoryId,
      tagId: sp.tagId,
      tagMode: sp.tagMode === "ne" ? "ne" : "eq",
      search: sp.search,
      from: isDayKey(sp.from) ? startOfDay(sp.from) : undefined,
      before: isDayKey(sp.to) ? endOfDay(sp.to) : undefined,
    }),
    getCategories(),
    getTags(),
    getRecentPayees(),
  ]);

  const total = expenses.reduce((s, e) => s + e.amount, 0);
  const filtered = !!(sp.categoryId || sp.tagId || sp.search || sp.from || sp.to);

  return (
    <div>
      <Header
        title="Expenses"
        description={`${expenses.length} ${expenses.length === 1 ? "expense" : "expenses"}, ${formatCurrency(total)} in total`}
        action={
          <>
            <div className="hidden md:block">
              <UpiPayDialog categories={categories} tags={tags} recentPayees={recentPayees} />
            </div>
            <ExpenseForm categories={categories} tags={tags} />
          </>
        }
      />

      <ExpenseFilters categories={categories} tags={tags} />

      <Card>
        <CardContent className="p-0">
          {expenses.length === 0 ? (
            <div className="px-6 py-16 text-center">
              <p className="font-semibold text-gray-900">{filtered ? "No matches" : "No expenses yet"}</p>
              <p className="mt-1 text-sm text-gray-600">
                {filtered ? "Try a different search, or clear the filters." : "Add your first one and it will show up here."}
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-gray-100">
              {expenses.map((e) => (
                <li key={e.id} className="flex items-start gap-3 px-4 py-3.5 transition-colors hover:bg-gray-50/60 sm:items-center sm:px-5">
                  <Initial text={e.description} color={e.category?.color} />
                  <div className="min-w-0 flex-1">
                    <p className="break-words text-sm font-medium text-gray-900 [overflow-wrap:anywhere]">{e.description}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      <span className="text-xs text-gray-600">{formatDate(e.date)}</span>
                      {e.category && <Badge variant="secondary" className="px-2 text-[11px]">{e.category.name}</Badge>}
                      {e.paymentMethod && <Badge variant="secondary" className="px-2 text-[11px]">{e.paymentMethod}</Badge>}
                      {e.tag && <TagChip name={e.tag.name} color={e.tag.color} />}
                    </div>
                    {e.note && <p className="mt-1 line-clamp-2 break-words text-xs text-gray-600">{e.note}</p>}
                  </div>
                  <div className="flex flex-shrink-0 flex-col items-end gap-0.5 sm:flex-row sm:items-center sm:gap-2">
                    <span className="text-sm font-bold tabular-nums text-gray-900">{formatCurrency(e.amount)}</span>
                    <div className="-mr-2 flex items-center">
                      <EditExpenseButton expense={e} categories={categories} tags={tags} />
                      <DeleteExpenseButton expense={{ id: e.id, description: e.description, amount: e.amount }} />
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <ScanPayFab categories={categories} tags={tags} recentPayees={recentPayees} />
    </div>
  );
}
