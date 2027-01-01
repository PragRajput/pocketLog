"use client";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Field } from "@/components/ui/field";
import { BANKS, PAYMENT_TYPES, buildPaymentMethod, parsePaymentMethod } from "@/lib/payment-method";

interface Props {
  id: string;
  value: string; // "" = not set
  onChange: (value: string) => void;
  disabled?: boolean;
}

// Keeps a value we don't list (from an older entry or an unusual SMS) selectable.
const withCurrent = (list: string[], current: string) => (current && !list.includes(current) ? [...list, current] : list);

/** "Paid with" and "Bank", side by side. */
export function PaymentMethodFields({ id, value, onChange, disabled }: Props) {
  const { type, bank } = parsePaymentMethod(value);
  const showBank = type ? type !== "Cash" : !!bank;

  const picker = (key: string, current: string, options: string[], update: (v: string) => void) => (
    <Select value={current || "none"} onValueChange={(v) => update(v === "none" ? "" : v)} disabled={disabled}>
      <SelectTrigger id={key}><SelectValue placeholder="Not set" /></SelectTrigger>
      <SelectContent>
        <SelectItem value="none">Not set</SelectItem>
        {withCurrent(options, current).map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}
      </SelectContent>
    </Select>
  );

  return (
    <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2">
      <Field label="Paid with" htmlFor={`${id}-type`} className={showBank ? "" : "min-[360px]:col-span-2"}>
        {picker(`${id}-type`, type, PAYMENT_TYPES, (t) => onChange(t ? buildPaymentMethod(t, bank) : ""))}
      </Field>
      {showBank && (
        <Field label="Bank" htmlFor={`${id}-bank`}>
          {picker(`${id}-bank`, bank, BANKS, (b) => onChange(buildPaymentMethod(type, b)))}
        </Field>
      )}
    </div>
  );
}
