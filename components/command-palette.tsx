"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Dialog, DialogContent, DialogTitle, DialogDescription,
} from "@/components/ui/dialog";
import {
  LayoutDashboard, Receipt, CreditCard, BarChart3, Tag,
  Search, ArrowRight, Plus, Settings,
} from "lucide-react";
import { cn } from "@/lib/utils";

const PAGES = [
  { label: "Dashboard", href: "/", icon: LayoutDashboard, keywords: ["home", "overview"] },
  { label: "Expenses", href: "/expenses", icon: Receipt, keywords: ["transactions", "list"] },
  { label: "EMIs", href: "/emis", icon: CreditCard, keywords: ["loan", "installment"] },
  { label: "Tags", href: "/tags", icon: Tag, keywords: ["labels", "group"] },
  { label: "Reports", href: "/reports", icon: BarChart3, keywords: ["analytics", "chart", "month"] },
  { label: "Settings", href: "/settings", icon: Settings, keywords: ["categories", "sms", "bank"] },
];

const OPEN_EVENT = "pocketlog:search";

/** Sits in the web menu; opens the palette. */
export function SearchButton() {
  return (
    <button
      type="button" onClick={() => window.dispatchEvent(new Event(OPEN_EVENT))}
      className="flex w-full items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-600 transition-colors hover:border-gray-300 hover:text-gray-900"
    >
      <Search size={15} />
      <span className="flex-1 text-left">Search</span>
      <kbd className="rounded bg-gray-100 px-1.5 py-0.5 font-mono text-[11px] text-gray-700">⌘K</kbd>
    </button>
  );
}

export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIdx, setActiveIdx] = useState(0);
  const router = useRouter();
  const [, startTransition] = useTransition();

  function toggle(next: boolean) {
    if (next) { setQuery(""); setActiveIdx(0); }
    setOpen(next);
  }

  // Cmd+K / Ctrl+K to open
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        toggle(!open);
      }
    }
    const onOpen = () => toggle(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(OPEN_EVENT, onOpen);
    };
  }, [open]);

  const q = query.toLowerCase().trim();

  const pageResults = PAGES.filter(
    (p) =>
      !q ||
      p.label.toLowerCase().includes(q) ||
      p.keywords.some((k) => k.includes(q))
  );

  // Searching expenses comes first unless the words match a page.
  const allResults = q
    ? [...pageResults, { label: `Search expenses for “${query.trim()}”`, href: `/expenses?search=${encodeURIComponent(query.trim())}`, icon: Search }]
    : [{ label: "Add expense", href: "/expenses?add=1", icon: Plus }, ...pageResults];

  function go(href: string) {
    setOpen(false);
    startTransition(() => router.push(href));
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIdx((i) => Math.min(i + 1, allResults.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIdx((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter" && allResults[activeIdx]) {
      go(allResults[activeIdx].href);
    }
  }

  return (
      <Dialog open={open} onOpenChange={toggle}>
        <DialogContent className="p-0 gap-0 max-w-lg overflow-hidden">
          <DialogTitle className="sr-only">Search</DialogTitle>
          <DialogDescription className="sr-only">
            Find a page or an expense.
          </DialogDescription>
          {/* Search input */}
          <div className="flex items-center gap-3 py-4 pl-4 pr-14 border-b border-gray-100">
            <Search className="h-4 w-4 text-gray-500 flex-shrink-0" />
            <input
              autoFocus
              className="flex-1 text-sm text-gray-900 placeholder:text-gray-500 outline-none bg-transparent"
              aria-label="Search" placeholder="Search pages and expenses"
              value={query}
              onChange={(e) => { setQuery(e.target.value); setActiveIdx(0); }}
              onKeyDown={onKeyDown}
            />
          </div>

          {/* Results */}
          <div className="max-h-80 overflow-y-auto py-1.5">
            {allResults.length === 0 ? (
              <p className="py-8 text-center text-sm text-gray-600">No results</p>
            ) : (
              allResults.map((item, i) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.href + item.label}
                    className={cn(
                      "w-full flex items-center gap-3 px-4 py-2.5 text-sm transition-colors text-left",
                      i === activeIdx
                        ? "bg-indigo-50 text-indigo-700"
                        : "text-gray-700 hover:bg-gray-50"
                    )}
                    onMouseEnter={() => setActiveIdx(i)}
                    onClick={() => go(item.href)}
                  >
                    <Icon
                      size={15}
                      className={i === activeIdx ? "text-indigo-500" : "text-gray-500"}
                    />
                    <span className="flex-1">{item.label}</span>
                    <ArrowRight size={13} className="text-gray-300" />
                  </button>
                );
              })
            )}
          </div>

        </DialogContent>
      </Dialog>
  );
}
