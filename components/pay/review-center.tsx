"use client";

import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { DialogOverlay } from "@/components/ui/dialog";
import type { DetectedPayment } from "@/lib/capture-actions";
import type { PendingPayment } from "@/lib/actions";
import { cn, formatCurrency } from "@/lib/utils";
import { Bell, CheckCircle2, ChevronRight, X } from "lucide-react";
import { DetectedItem } from "./detected-item";
import { PendingItem } from "./pending-item";

interface Option { id: string; name: string; color: string }

const ReviewContext = createContext({ count: 0, total: 0, openPanel: () => {} });

interface ProviderProps {
  detected: DetectedPayment[];
  pending: PendingPayment[];
  categories: Option[];
  tags: Option[];
  children: React.ReactNode;
}

// Everything waiting for a yes or no: bank SMS payments and unconfirmed Scan & Pay.
export function ReviewProvider({ detected, pending, categories, tags, children }: ProviderProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const panel = useRef<HTMLDivElement>(null);

  // Coming back from a payment app: pick up whatever the bank SMS just added.
  useEffect(() => {
    const onVisible = () => { if (document.visibilityState === "visible") router.refresh(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [router]);

  const count = detected.length + pending.length;
  const total = [...detected, ...pending].reduce((sum, p) => sum + p.amount, 0);
  const value = useMemo(
    () => ({ count, total, openPanel: () => { setOpen(true); router.refresh(); } }),
    [count, total, router],
  );

  return (
    <ReviewContext.Provider value={value}>
      {children}
      <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
        <DialogPrimitive.Portal>
          <DialogOverlay className="md:bg-black/20 md:backdrop-blur-none" />
          <DialogPrimitive.Content
            ref={panel}
            // Nothing in the list should look pre-selected.
            onOpenAutoFocus={(e) => { e.preventDefault(); panel.current?.focus(); }}
            className={cn(
              "review-panel fixed z-50 flex flex-col bg-slate-50 shadow-xl focus:outline-none",
              "inset-x-0 bottom-0 max-h-[85dvh] rounded-t-2xl",
              // 93rem = sidebar + page width, so it stays under the bell on wide screens.
              "md:inset-x-auto md:bottom-auto md:right-[max(2rem,calc(100vw-93rem))] md:top-20 md:max-h-[calc(100dvh-6.5rem)] md:w-[27rem] md:rounded-2xl md:border md:border-gray-200",
            )}
          >
            <div className="flex items-start gap-3 border-b border-gray-200 px-5 py-4">
              <div className="min-w-0 flex-1">
                <DialogPrimitive.Title className="text-base font-semibold text-gray-900">Payments to review</DialogPrimitive.Title>
                <DialogPrimitive.Description className="mt-0.5 text-xs text-gray-500">
                  {count ? "These aren't in your expenses yet." : "Nothing to review."}
                </DialogPrimitive.Description>
              </div>
              <DialogPrimitive.Close aria-label="Close" className="-mr-2 -mt-1 rounded-lg p-2 text-gray-500 hover:bg-gray-200/60">
                <X className="h-5 w-5" />
              </DialogPrimitive.Close>
            </div>

            <div className="space-y-5 overflow-y-auto overscroll-contain p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
              {count === 0 && (
                <div className="flex flex-col items-center px-6 py-10 text-center">
                  <CheckCircle2 className="h-10 w-10 text-emerald-500" />
                  <p className="mt-3 text-sm font-semibold text-gray-900">All caught up</p>
                  <p className="mt-1 text-xs text-gray-500">When your bank texts you about a payment, it shows up here.</p>
                </div>
              )}
              {detected.length > 0 && (
                <Group title="Detected payments" hint="Tap one to log it">
                  <ul className="divide-y divide-gray-100 overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
                    {detected.map((p) => <DetectedItem key={p.id} payment={p} categories={categories} tags={tags} />)}
                  </ul>
                </Group>
              )}
              {pending.length > 0 && (
                <Group title="Scan & Pay" hint="Did you pay these?">
                  {pending.map((p) => <PendingItem key={p.id} payment={p} />)}
                </Group>
              )}
            </div>
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </ReviewContext.Provider>
  );
}

function Group({ title, hint, children }: { title: string; hint: string; children: React.ReactNode }) {
  return (
    <section aria-label={title}>
      <h3 className="mb-2 px-1 text-xs font-semibold text-gray-700">
        {title} <span className="font-normal text-gray-500">· {hint}</span>
      </h3>
      <div className="space-y-3">{children}</div>
    </section>
  );
}

const label = (count: number) => `${count} payment${count === 1 ? "" : "s"} to review`;

export function ReviewBell({ className }: { className?: string }) {
  const { count, openPanel } = useContext(ReviewContext);
  return (
    <button
      type="button" onClick={openPanel} aria-haspopup="dialog"
      aria-label={count ? label(count) : "Payments to review"}
      className={cn("relative rounded-lg p-2 text-gray-500 transition-colors hover:bg-gray-100", className)}
    >
      <Bell className="h-5 w-5" />
      {count > 0 && (
        <span className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-red-600 px-1 text-[11px] font-bold leading-none text-white ring-2 ring-white">
          {count > 9 ? "9+" : count}
        </span>
      )}
    </button>
  );
}

// These payments aren't in the totals below it, so the dashboard says so.
export function ReviewBanner() {
  const { count, total, openPanel } = useContext(ReviewContext);
  if (count === 0) return null;
  return (
    <button
      type="button" onClick={openPanel} aria-haspopup="dialog"
      className="mb-4 flex w-full items-center gap-2.5 rounded-xl border border-indigo-100 bg-indigo-50 px-4 py-3 text-left text-sm text-indigo-900 transition-colors hover:bg-indigo-100/70"
    >
      <Bell className="h-4 w-4 flex-shrink-0 text-indigo-600" />
      <span className="min-w-0 flex-1">
        <span className="font-semibold">{label(count)}</span> · {formatCurrency(total)}
      </span>
      <ChevronRight className="h-4 w-4 flex-shrink-0 text-indigo-400" />
    </button>
  );
}
