"use client";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ColorLabel } from "@/components/ui/color-label";

export interface CategoryOption { id: string; name: string; color: string }

interface Props {
  id: string;
  categories: CategoryOption[];
  value: string; // "" = none
  onChange: (id: string) => void;
  noneLabel?: string;
  disabled?: boolean;
}

export function CategorySelect({ id, categories, value, onChange, noneLabel = "No category", disabled }: Props) {
  return (
    <Select value={value || "none"} onValueChange={(v) => onChange(v === "none" ? "" : v)} disabled={disabled}>
      <SelectTrigger id={id}><SelectValue placeholder={noneLabel} /></SelectTrigger>
      <SelectContent>
        <SelectItem value="none">{noneLabel}</SelectItem>
        {categories.map((c) => (
          <SelectItem key={c.id} value={c.id}><ColorLabel color={c.color}>{c.name}</ColorLabel></SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
