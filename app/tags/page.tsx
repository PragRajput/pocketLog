import { getTags } from "@/lib/actions";
import { Header } from "@/components/layout/header";
import { Card, CardContent } from "@/components/ui/card";
import { dayKey } from "@/lib/dates";
import { formatCurrency, formatDate } from "@/lib/utils";
import { ArrowRight, TagIcon } from "lucide-react";
import Link from "next/link";
import { DeleteTagButton } from "@/components/tags/delete-tag-button";
import { TagForm, EditTagButton } from "@/components/tags/tag-form";

const LATEST = 3;

export default async function TagsPage() {
  const tags = (await getTags())
    .map((t) => {
      const payments = [...t.expenses].sort((a, b) => +new Date(b.date) - +new Date(a.date)); // newest first
      return { ...t, payments, total: payments.reduce((s, e) => s + e.amount, 0) };
    })
    .sort((a, b) => b.total - a.total);

  return (
    <div>
      <Header title="Tags" description="See what a trip, repair or project cost you in total." action={<TagForm />} />

      {tags.length === 0 && (
        <Card className="border-dashed border-gray-300">
          <CardContent className="flex flex-col items-center px-6 py-14 text-center">
            <TagIcon className="h-9 w-9 text-indigo-500" />
            <p className="mt-3 text-base font-semibold text-gray-900">No tags yet</p>
            <p className="mt-1 max-w-xs text-sm text-gray-600">
              Going to Goa? Make a “Goa trip” tag, add it to every expense on the way, and the total shows up here.
            </p>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 xl:grid-cols-3">
        {tags.map((t) => {
          const first = t.payments.at(-1), last = t.payments[0];
          const count = t.payments.length;
          return (
            <Card key={t.id} className="flex flex-col">
              <CardContent className="flex flex-1 flex-col p-4 sm:p-5">
                <div className="flex items-start gap-2.5">
                  <span aria-hidden className="mt-1.5 h-3 w-3 flex-shrink-0 rounded-full" style={{ backgroundColor: t.color }} />
                  <h2 className="min-w-0 flex-1 break-words font-semibold text-gray-900 [overflow-wrap:anywhere]">{t.name}</h2>
                  <div className="-mr-2 -mt-1.5 flex flex-shrink-0">
                    <EditTagButton tag={{ id: t.id, name: t.name, color: t.color, note: t.note }} />
                    <DeleteTagButton tag={{ id: t.id, name: t.name }} />
                  </div>
                </div>

                <p className="mt-2 text-2xl font-bold tabular-nums text-gray-900">{formatCurrency(t.total)}</p>
                <p className="mt-0.5 text-xs text-gray-600">
                  {!first || !last
                    ? "Not used on any expense yet"
                    : dayKey(first.date) === dayKey(last.date)
                      ? `${count} ${count === 1 ? "expense" : "expenses"} on ${formatDate(last.date)}`
                      : `${count} expenses, ${formatDate(first.date)} to ${formatDate(last.date)}`}
                </p>

                {t.note && <p className="mt-3 whitespace-pre-wrap break-words text-sm text-gray-700">{t.note}</p>}

                {count > 1 && (
                  <ul className="mt-3 space-y-1.5 border-t border-gray-100 pt-3 text-sm">
                    {t.payments.slice(0, LATEST).map((e) => (
                      <li key={e.id} className="flex justify-between gap-3">
                        <span className="text-gray-600">{formatDate(e.date)}</span>
                        <span className="font-medium tabular-nums text-gray-900">{formatCurrency(e.amount)}</span>
                      </li>
                    ))}
                  </ul>
                )}

                {count > 0 && (
                  <Link
                    href={`/expenses?tagId=${t.id}`} aria-label={`See expenses tagged ${t.name}`}
                    className="mt-auto inline-flex w-fit items-center gap-1 pt-3 text-sm font-medium text-indigo-600 hover:underline"
                  >
                    {count > LATEST ? `See all ${count}` : "See expenses"} <ArrowRight size={14} />
                  </Link>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
