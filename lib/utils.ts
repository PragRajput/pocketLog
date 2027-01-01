import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { currentMonth, dayKey } from "./dates";

export { formatDate } from "./dates";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const rupees = (digits: number) => new Intl.NumberFormat("en-IN", {
  style: "currency", currency: "INR", minimumFractionDigits: digits, maximumFractionDigits: digits,
});
const whole = rupees(0);
const withPaise = rupees(2);

/** Exact amount. Paise show only when there are some. */
export function formatCurrency(amount: number): string {
  return (Math.round(amount * 100) % 100 ? withPaise : whole).format(amount);
}

/** Nearest rupee, for totals and averages. */
export const formatWhole = (amount: number) => whole.format(amount);

/** Short chart labels: ₹50, ₹2.5k, ₹1.2L, ₹3Cr. */
export function formatAxis(amount: number): string {
  const [size, unit] = amount >= 1e7 ? [1e7, "Cr"] : amount >= 1e5 ? [1e5, "L"] : amount >= 1e3 ? [1e3, "k"] : [1, ""];
  return `₹${Number((amount / size).toFixed(2))}${unit}`;
}

// ─── EMI helpers ──────────────────────────────────────────

export function getInstallmentNo(emi: { startMonth: number; startYear: number }, month: number, year: number) {
  return (year - emi.startYear) * 12 + (month - emi.startMonth) + 1;
}

export function isEMIActiveForMonth(
  emi: { startMonth: number; startYear: number; tenure: number; status: string; closedAt: Date | null },
  month: number,
  year: number
) {
  const no = getInstallmentNo(emi, month, year);
  if (no < 1 || no > emi.tenure) return false;
  if (emi.status === "closed" && emi.closedAt) {
    const [closedYear, closedMonth] = dayKey(emi.closedAt).split("-").map(Number);
    if (year > closedYear || (year === closedYear && month > closedMonth)) return false;
  }
  return true;
}

type EMISchedule = {
  startMonth: number; startYear: number; tenure: number;
  payments: { month: number; year: number }[];
};

/** Installments ticked off that are part of the schedule, which can change on edit. */
export function countPaid(emi: EMISchedule) {
  return emi.payments.filter((p) => {
    const no = getInstallmentNo(emi, p.month, p.year);
    return no >= 1 && no <= emi.tenure;
  }).length;
}

/** Months before this one that were never marked as paid. */
export function countMissed(emi: EMISchedule) {
  const { month, year } = currentMonth();
  const past = Math.min(Math.max(getInstallmentNo(emi, month, year) - 1, 0), emi.tenure);
  const paid = emi.payments.filter((p) => {
    const no = getInstallmentNo(emi, p.month, p.year);
    return no >= 1 && no <= past;
  }).length;
  return past - paid;
}
