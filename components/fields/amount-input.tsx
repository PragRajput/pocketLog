import { Input, type InputProps } from "@/components/ui/input";

/** Rupees, with paise. Refuses zero unless `allowZero`. */
export function AmountInput({ allowZero, ...props }: InputProps & { allowZero?: boolean }) {
  return <Input type="number" inputMode="decimal" placeholder="0" min={allowZero ? "0" : "0.01"} step="0.01" {...props} />;
}
