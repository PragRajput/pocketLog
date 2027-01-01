const NAMES: Record<string, string> = {
  "#22c55e": "Green", "#f97316": "Orange", "#f59e0b": "Amber", "#0ea5e9": "Sky blue", "#eab308": "Yellow",
  "#8b5cf6": "Violet", "#ef4444": "Red", "#6366f1": "Indigo", "#ec4899": "Pink", "#a855f7": "Purple",
  "#14b8a6": "Teal", "#84cc16": "Lime", "#06b6d4": "Cyan", "#10b981": "Emerald", "#64748b": "Grey",
};
export const COLORS = Object.keys(NAMES);

export function ColorPicker({ value, onChange }: { value: string; onChange: (color: string) => void }) {
  // An older colour that isn't on the list stays selectable.
  const options = COLORS.includes(value) ? COLORS : [...COLORS, value];
  return (
    <div role="group" aria-label="Colour" className="grid grid-cols-8 justify-items-center gap-y-2 sm:flex sm:flex-wrap sm:gap-3">
      {options.map((c) => (
        <button
          key={c} type="button" onClick={() => onChange(c)} aria-label={NAMES[c] ?? "Current colour"} aria-pressed={value === c}
          className="h-8 w-8 flex-shrink-0 rounded-full transition-transform hover:scale-110 sm:h-6 sm:w-6"
          style={{ backgroundColor: c, outline: value === c ? `3px solid ${c}` : "none", outlineOffset: "2px" }}
        />
      ))}
    </div>
  );
}
