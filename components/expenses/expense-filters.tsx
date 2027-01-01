"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { ColorLabel } from "@/components/ui/color-label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CategorySelect, type CategoryOption } from "@/components/fields/category-select";
import type { TagOption } from "@/components/fields/tag-select";
import { cn } from "@/lib/utils";
import { Loader2, Search, SlidersHorizontal, X } from "lucide-react";

// Phones show today's date in an empty date box, as if the filter were on.
function DateFilter({ id, value, ...props }: { id: string; value: string; min?: string; max?: string; onChange: (e: React.ChangeEvent<HTMLInputElement>) => void }) {
  return (
    <div className="relative">
      <Input id={id} type="date" value={value} data-empty={!value || undefined} className="peer" {...props} />
      {!value && <span aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-base text-gray-900 peer-focus:hidden md:text-sm">Any date</span>}
    </div>
  );
}

const PANEL_KEYS = ["tagId", "categoryId", "from", "to"];
const FILTER_KEYS = ["search", "tagMode", ...PANEL_KEYS];

export function ExpenseFilters({ categories, tags }: { categories: CategoryOption[]; tags: TagOption[] }) {
  const router = useRouter();
  const params = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const [open, setOpen] = useState(false); // phones only; always shown on wider screens

  // The latest filters, including ones still loading, so quick changes don't undo each other.
  const latest = useRef(new URLSearchParams(params));
  useEffect(() => { latest.current = new URLSearchParams(params); }, [params]);

  const urlSearch = params.get("search") ?? "";
  const [search, setSearch] = useState(urlSearch);
  const [sent, setSent] = useState(urlSearch);
  const [seen, setSeen] = useState(urlSearch);
  const typing = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(typing.current), []);

  // The search changed from outside this box (Clear, Back, or ⌘K).
  if (urlSearch !== seen) {
    setSeen(urlSearch);
    if (urlSearch !== sent) { setSearch(urlSearch); setSent(urlSearch); }
  }

  function apply(changes: Record<string, string | null>) {
    const next = new URLSearchParams(latest.current);
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    latest.current = next;
    // Replace, so Back leaves the page instead of undoing filters one by one.
    startTransition(() => router.replace(next.size ? `/expenses?${next}` : "/expenses", { scroll: false }));
  }

  function type(value: string) {
    setSearch(value);
    clearTimeout(typing.current);
    typing.current = setTimeout(() => { setSent(value.trim()); apply({ search: value.trim() || null }); }, 300);
  }

  function clear() {
    clearTimeout(typing.current);
    setSearch(""); setSent("");
    apply(Object.fromEntries(FILTER_KEYS.map((k) => [k, null])));
  }

  const count = PANEL_KEYS.filter((k) => params.has(k)).length;
  const hasFilters = FILTER_KEYS.some((k) => params.has(k));
  const tagId = params.get("tagId");
  const from = params.get("from") ?? "";
  const to = params.get("to") ?? "";

  return (
    <div className="mb-5 space-y-3">
      <div className="flex gap-2">
        <div className="relative min-w-0 flex-1">
          {isPending
            ? <Loader2 className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-indigo-600" />
            : <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500" />}
          <Input
            type="search" aria-label="Search expenses" placeholder="Search by name, note or tag" enterKeyHint="search"
            className="pl-9" value={search} onChange={(e) => type(e.target.value)}
          />
        </div>
        <Button
          variant="outline" size="icon" className="relative md:hidden"
          aria-label={count ? `Filters, ${count} on` : "Filters"} aria-expanded={open} onClick={() => setOpen((v) => !v)}
        >
          <SlidersHorizontal size={18} />
          {count > 0 && (
            <span className="absolute -right-1.5 -top-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-indigo-600 px-1 text-[11px] font-bold text-white">
              {count}
            </span>
          )}
        </Button>
        {hasFilters && (
          <Button variant="ghost" className="flex-shrink-0 px-3" aria-label="Clear filters" onClick={clear}>
            <X size={16} /> <span className="hidden md:inline">Clear</span>
          </Button>
        )}
      </div>

      <div
        className={cn(
          open ? "grid" : "hidden",
          "grid-cols-2 gap-3 rounded-xl border border-gray-200 bg-white p-4 md:grid md:border-0 lg:grid-cols-4 md:bg-transparent md:p-0",
        )}
      >
        <Field label="Category" htmlFor="filter-category" className="col-span-2 lg:col-span-1">
          <CategorySelect
            id="filter-category" noneLabel="All categories" categories={categories}
            value={params.get("categoryId") ?? ""} onChange={(v) => apply({ categoryId: v || null })}
          />
        </Field>

        <Field label="Tag" htmlFor="filter-tag" className="col-span-2 lg:col-span-1">
          <div className="flex gap-2">
            {tagId && (
              <Select value={params.get("tagMode") === "ne" ? "ne" : "eq"} onValueChange={(v) => apply({ tagMode: v === "ne" ? "ne" : null })}>
                <SelectTrigger aria-label="Match" className="w-24 flex-shrink-0"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="eq">Is</SelectItem>
                  <SelectItem value="ne">Is not</SelectItem>
                </SelectContent>
              </Select>
            )}
            <Select
              value={tagId ?? "all"} disabled={!tags.length}
              onValueChange={(v) => apply(v === "all" ? { tagId: null, tagMode: null } : { tagId: v })}
            >
              <SelectTrigger id="filter-tag"><SelectValue placeholder="All tags" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{tags.length ? "All tags" : "No tags yet"}</SelectItem>
                {tags.map((t) => (
                  <SelectItem key={t.id} value={t.id}><ColorLabel color={t.color}>{t.name}</ColorLabel></SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </Field>

        <Field label="From" htmlFor="filter-from">
          <DateFilter id="filter-from" max={to || undefined} value={from} onChange={(e) => apply({ from: e.target.value || null })} />
        </Field>
        <Field label="To" htmlFor="filter-to">
          <DateFilter id="filter-to" min={from || undefined} value={to} onChange={(e) => apply({ to: e.target.value || null })} />
        </Field>
      </div>
    </div>
  );
}
