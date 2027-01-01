import { getEMIs, type EMIWithPayments } from "@/lib/emi-actions";
import { Header } from "@/components/layout/header";
import { Card, CardContent } from "@/components/ui/card";
import { EMIForm, EditEMIButton } from "@/components/emis/emi-form";
import { MarkPaidButton, CloseEMIButton, ReopenEMIButton, DeleteEMIButton, EMIHistory } from "@/components/emis/emi-actions-buttons";
import { MONTHS, MONTHS_SHORT, currentMonth, shiftMonth } from "@/lib/dates";
import { countPaid, formatCurrency, formatDate, formatWhole, getInstallmentNo, isEMIActiveForMonth } from "@/lib/utils";
import { CreditCard } from "lucide-react";

function statusOf(emi: EMIWithPayments, paidCount: number, paidNow: boolean, installmentNo: number) {
  if (paidCount >= emi.tenure) return { label: "Fully paid", style: "bg-emerald-50 text-emerald-800" };
  if (paidNow) return { label: "Paid this month", style: "bg-emerald-50 text-emerald-800" };
  if (installmentNo < 1) return { label: `Starts ${MONTHS_SHORT[emi.startMonth - 1]} ${emi.startYear}`, style: "bg-gray-100 text-gray-700" };
  if (installmentNo > emi.tenure) return { label: "Past its last month", style: "bg-amber-50 text-amber-800" };
  return { label: "Due this month", style: "bg-amber-50 text-amber-800" };
}

export default async function EMIsPage() {
  const emis = await getEMIs();
  const { month, year } = currentMonth();

  const active = emis.filter((e) => e.status === "active");
  const closed = emis.filter((e) => e.status === "closed");
  const dueNow = active.reduce((s, e) => (isEMIActiveForMonth(e, month, year) ? s + e.amount : s), 0);
  const leftToPay = active.reduce((s, e) => s + (e.tenure - countPaid(e)) * e.amount, 0);

  return (
    <div>
      <Header
        title="EMIs"
        description={active.length ? `${active.length} running` : "Your loans and monthly installments"}
        action={<EMIForm />}
      />

      {active.length > 0 && (
        <div className="mb-4 grid grid-cols-2 gap-3">
          {[[`${MONTHS[month - 1]} total`, dueNow], ["Left to pay", leftToPay]].map(([label, value]) => (
            <Card key={label}>
              <CardContent className="p-4 sm:p-5">
                <p className="text-xs text-gray-600">{label}</p>
                <p className="mt-1 text-lg font-bold tabular-nums text-gray-900 sm:text-2xl">{formatWhole(value as number)}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {emis.length === 0 && (
        <Card className="border-dashed border-gray-300">
          <CardContent className="flex flex-col items-center px-6 py-14 text-center">
            <CreditCard className="h-9 w-9 text-indigo-500" />
            <p className="mt-3 text-base font-semibold text-gray-900">No EMIs yet</p>
            <p className="mt-1 max-w-xs text-sm text-gray-600">Add a loan and tick off each month as you pay it.</p>
          </CardContent>
        </Card>
      )}

      <div className="space-y-4">
        {active.map((emi) => {
          const installmentNo = getInstallmentNo(emi, month, year);
          const due = isEMIActiveForMonth(emi, month, year);
          const paidNow = emi.payments.some((p) => p.month === month && p.year === year);
          const paidCount = countPaid(emi);
          const left = emi.tenure - paidCount;
          const end = shiftMonth(emi.startYear, emi.startMonth, emi.tenure - 1);
          const fees = (emi.processingFee ?? 0) + (emi.gstOnFee ?? 0) + (emi.otherCharges ?? 0);
          const status = statusOf(emi, paidCount, paidNow, installmentNo);
          const stats: [string, string][] = [
            ["Months left", String(left)],
            ["Left to pay", formatWhole(left * emi.amount)],
            ["Last installment", `${MONTHS_SHORT[end.month - 1]} ${end.year}`],
            [fees ? "Total with fees" : "Total", formatWhole(emi.amount * emi.tenure + fees)],
          ];

          return (
            <Card key={emi.id}>
              <CardContent className="p-4 sm:p-5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="break-words font-semibold text-gray-900">{emi.name}</h2>
                    <p className="mt-0.5 break-words text-sm text-gray-600">
                      <span className="font-semibold text-gray-900">{formatCurrency(emi.amount)}</span> a month
                      {emi.lender && `, ${emi.lender}`}
                    </p>
                  </div>
                  <div className="-mr-2 -mt-1.5 flex flex-shrink-0">
                    <EditEMIButton emi={emi} />
                    <CloseEMIButton emi={{ id: emi.id, name: emi.name }} />
                    <DeleteEMIButton emi={{ id: emi.id, name: emi.name }} />
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${status.style}`}>{status.label}</span>
                  <span className="text-xs text-gray-600">{paidCount} of {emi.tenure} paid</span>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-gray-100">
                  <div
                    className={`h-full rounded-full ${left ? "bg-indigo-600" : "bg-emerald-600"}`}
                    style={{ width: `${(paidCount / emi.tenure) * 100}%` }}
                  />
                </div>

                <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 lg:grid-cols-4">
                  {stats.map(([label, value]) => (
                    <div key={label}>
                      <dt className="text-xs text-gray-600">{label}</dt>
                      <dd className="mt-0.5 text-sm font-semibold tabular-nums text-gray-900">{value}</dd>
                    </div>
                  ))}
                </dl>

                {fees > 0 && (
                  <p className="mt-3 text-xs text-gray-600">
                    Fees: {[
                      emi.processingFee && `processing ${formatCurrency(emi.processingFee)}`,
                      emi.gstOnFee && `GST ${formatCurrency(emi.gstOnFee)}`,
                      emi.otherCharges && `${emi.otherChargesNote || "other"} ${formatCurrency(emi.otherCharges)}`,
                    ].filter(Boolean).join(", ")}
                  </p>
                )}
                {emi.note && <p className="mt-2 whitespace-pre-wrap break-words text-xs text-gray-600">{emi.note}</p>}

                {due && (
                  <div className={`mt-4 flex items-center justify-between gap-3 rounded-xl py-2 pl-3 pr-2 text-sm ${paidNow ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-900"}`}>
                    <span className="min-w-0">{MONTHS[month - 1]}: installment {installmentNo} {paidNow ? "paid" : "is due"}</span>
                    <MarkPaidButton emiId={emi.id} month={month} year={year} installmentNo={installmentNo} paid={paidNow} />
                  </div>
                )}

                <EMIHistory emi={{ id: emi.id, startMonth: emi.startMonth, startYear: emi.startYear, tenure: emi.tenure, payments: emi.payments.map((p) => ({ month: p.month, year: p.year })) }} />
              </CardContent>
            </Card>
          );
        })}
      </div>

      {closed.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-3 text-sm font-semibold text-gray-700">Closed</h2>
          <Card>
            <ul className="divide-y divide-gray-100">
              {closed.map((emi) => (
                <li key={emi.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 p-4">
                  <div className="min-w-0 flex-1 basis-48">
                    <p className="break-words text-sm font-medium text-gray-900">{emi.name}</p>
                    <p className="mt-0.5 text-xs text-gray-600">
                      {formatCurrency(emi.amount)} a month{emi.lender && `, ${emi.lender}`}. {countPaid(emi)} of {emi.tenure} paid
                      {emi.closedAt && `, closed ${formatDate(emi.closedAt)}`}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <ReopenEMIButton emi={{ id: emi.id, name: emi.name }} />
                    <DeleteEMIButton emi={{ id: emi.id, name: emi.name }} />
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        </section>
      )}
    </div>
  );
}
