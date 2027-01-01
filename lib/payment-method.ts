// A payment method is stored as one string: "UPI · HDFC", "Cash", or just a bank
// when the SMS didn't say how it was paid.
export const PAYMENT_TYPES = ["UPI", "Credit Card", "Debit Card", "Net Banking", "Cash"];
export const BANKS = [
  "HDFC", "ICICI", "SBI", "Axis", "Kotak", "IDFC", "Canara", "PNB", "Bank of Baroda", "Union Bank",
  "Yes Bank", "IndusInd", "Federal", "RBL", "AU", "Amex", "Citi", "Standard Chartered",
];

export function parsePaymentMethod(value: string | null | undefined): { type: string; bank: string } {
  if (!value) return { type: "", bank: "" };
  const [first, bank = ""] = value.split(" · ");
  return !bank && BANKS.includes(first) ? { type: "", bank: first } : { type: first, bank };
}

export function buildPaymentMethod(type: string, bank: string): string {
  if (type === "Cash") return type;
  return [type, bank].filter(Boolean).join(" · ");
}
