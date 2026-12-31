/** Vertical bars — spend over time on the admin usage dashboard. */
export function VBarChart({
  items,
  height = 150,
  format,
}: {
  items: { label: string; value: number; color: string }[];
  height?: number;
  format?: (value: number) => string;
}) {
  const max = Math.max(1, ...items.map((i) => i.value));
  const label = format ?? ((value: number) => String(value));
  return (
    <div className="flex items-end gap-4" style={{ height }}>
      {items.map((it) => (
        <div key={it.label} className="flex h-full flex-1 flex-col items-center justify-end gap-2">
          <div className="text-[11px] font-medium text-muted">{label(it.value)}</div>
          <div
            className="w-full rounded-t-md transition-all"
            // A valid two-stop gradient: `hsl(...)55` is not a colour (LAYOUT-001), so the bar never painted.
            style={{
              height: `${(it.value / max) * 100}%`,
              background: it.value > 0
                ? `linear-gradient(180deg, ${it.color}, color-mix(in oklab, ${it.color} 35%, transparent))`
                : 'none',
            }}
          />
          <div className="text-[11px] text-muted">{it.label}</div>
        </div>
      ))}
    </div>
  );
}
