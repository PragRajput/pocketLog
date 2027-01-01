"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectSeparator, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ColorLabel } from "@/components/ui/color-label";
import { createTag } from "@/lib/actions";
import { toastFailed } from "@/lib/toast";
import { Loader2, X } from "lucide-react";

export interface TagOption { id: string; name: string; color: string }

interface Props {
  id: string;
  tags: TagOption[];
  value: string; // "" = none
  onChange: (id: string) => void;
  disabled?: boolean;
}

/** Picks a tag, or makes a new one without leaving the form. */
export function TagSelect({ id, tags, value, onChange, disabled }: Props) {
  const [created, setCreated] = useState<TagOption[]>([]);
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState("");
  const [saving, startSaving] = useTransition();

  const known = new Set(tags.map((t) => t.id));
  const all = [...tags, ...created.filter((t) => !known.has(t.id))].sort((a, b) => a.name.localeCompare(b.name));

  function stopNaming() { setNaming(false); setName(""); }

  function add() {
    if (!name.trim() || saving) return;
    startSaving(async () => {
      try {
        const { tag } = await createTag({ name: name.trim() }); // reuses a tag with the same name
        setCreated((prev) => [...prev, tag]);
        onChange(tag.id);
        stopNaming();
      } catch {
        toastFailed("add the tag");
      }
    });
  }

  if (naming) {
    return (
      <div className="flex items-center gap-1.5">
        <Input
          id={id} value={name} maxLength={60} placeholder="Tag name" autoFocus enterKeyHint="done" className="min-w-0 flex-1"
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") { e.preventDefault(); add(); }
            if (e.key === "Escape") { e.stopPropagation(); stopNaming(); }
          }}
        />
        <Button type="button" variant="secondary" className="px-3" onClick={add} disabled={saving || !name.trim()}>
          {saving ? <Loader2 size={15} className="animate-spin" /> : "Add"}
        </Button>
        <button type="button" aria-label="Cancel new tag" onClick={stopNaming} className="rounded-lg p-2 text-gray-500 hover:bg-gray-100">
          <X size={16} />
        </button>
      </div>
    );
  }

  return (
    <Select
      value={value || "none"} disabled={disabled}
      onValueChange={(v) => (v === "new" ? setNaming(true) : onChange(v === "none" ? "" : v))}
    >
      <SelectTrigger id={id}><SelectValue placeholder="No tag" /></SelectTrigger>
      <SelectContent>
        <SelectItem value="none">No tag</SelectItem>
        {all.map((t) => (
          <SelectItem key={t.id} value={t.id}><ColorLabel color={t.color}>{t.name}</ColorLabel></SelectItem>
        ))}
        <SelectSeparator />
        <SelectItem value="new" className="font-medium text-indigo-600">+ New tag</SelectItem>
      </SelectContent>
    </Select>
  );
}
