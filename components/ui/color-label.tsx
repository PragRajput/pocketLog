import { cn } from "@/lib/utils";

/** A colour dot and a name. A long name shortens, or wraps if asked to. */
export function ColorLabel({ color, wrap, children }: { color: string; wrap?: boolean; children: React.ReactNode }) {
  return (
    <span className="flex min-w-0 items-center gap-2">
      <span aria-hidden className="h-2.5 w-2.5 flex-shrink-0 rounded-full" style={{ backgroundColor: color }} />
      <span className={wrap ? "min-w-0 break-words" : "truncate"}>{children}</span>
    </span>
  );
}

// Text in any colour the user picked stays readable: a pale tint behind, a darker shade on top.
const tint = (color: string) => ({
  backgroundColor: `color-mix(in oklab, ${color} 16%, white)`,
  color: `color-mix(in oklab, ${color} 45%, black)`,
});

export function TagChip({ name, color, className }: { name: string; color: string; className?: string }) {
  return (
    <span className={cn("inline-block max-w-full truncate rounded-full px-2 py-0.5 align-middle text-[11px] font-medium", className)} style={tint(color)}>
      #{name}
    </span>
  );
}

/** Round badge with the first letter of an expense, in its category's colour. */
export function Initial({ text, color, className }: { text: string; color?: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn("flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full text-sm font-bold uppercase transition-colors", className)}
      style={tint(color ?? "#94a3b8")}
    >
      {[...text.trim()][0] ?? "₹"}
    </span>
  );
}
