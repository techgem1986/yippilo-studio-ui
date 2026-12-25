import { useId } from 'react';

export interface SeriesDef {
  key: string;
  label: string;
  color: string;
}

/** Multi-series line chart with soft area fill — used for Video performance on the dashboard. */
export function LineChart({
  data,
  series,
  height = 190,
}: {
  data: Record<string, string | number>[];
  series: SeriesDef[];
  height?: number;
}) {
  const id = useId().replace(/:/g, '');
  const W = 640;
  const H = 200;
  const pad = { top: 14, right: 12, bottom: 26, left: 28 };
  const values = data.flatMap((d) => series.map((s) => Number(d[s.key] ?? 0)));
  const max = Math.max(1, ...values);
  const stepX = (W - pad.left - pad.right) / Math.max(1, data.length - 1);
  const x = (i: number) => pad.left + i * stepX;
  const y = (v: number) => H - pad.bottom - (v / max) * (H - pad.top - pad.bottom);

  return (
    <div className="w-full" style={{ height }}>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="h-full w-full">
        {[0, 0.25, 0.5, 0.75, 1].map((t) => (
          <line key={t} x1={pad.left} x2={W - pad.right} y1={y(max * t)} y2={y(max * t)} stroke="hsl(var(--line))" strokeWidth={1} vectorEffect="non-scaling-stroke" opacity={0.7} />
        ))}
        {series.map((s) => {
          const pts = data.map((d, i) => `${x(i)},${y(Number(d[s.key] ?? 0))}`).join(' ');
          const area = `${pad.left},${y(0)} ${pts} ${x(data.length - 1)},${y(0)}`;
          return (
            <g key={s.key}>
              <defs>
                <linearGradient id={`${id}-${s.key}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={s.color} stopOpacity={0.28} />
                  <stop offset="100%" stopColor={s.color} stopOpacity={0} />
                </linearGradient>
              </defs>
              <polygon points={area} fill={`url(#${id}-${s.key})`} />
              <polyline points={pts} fill="none" stroke={s.color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
              {data.map((d, i) => (
                <circle key={i} cx={x(i)} cy={y(Number(d[s.key] ?? 0))} r={2.6} fill={s.color} />
              ))}
            </g>
          );
        })}
        {data.map((d, i) => (
          <text key={i} x={x(i)} y={H - 8} textAnchor="middle" fontSize={10} fill="hsl(var(--muted))">
            {d.label}
          </text>
        ))}
      </svg>
    </div>
  );
}

/** Horizontal bar list — used for AI expenditure by provider. */
export function HBarList({
  items,
  format,
  tone = 'hsl(var(--primary))',
}: {
  items: { label: string; value: number }[];
  format?: (v: number) => string;
  tone?: string;
}) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <div className="space-y-2.5">
      {items.map((item) => (
        <div key={item.label}>
          <div className="mb-1 flex items-center justify-between text-xs">
            <span className="text-muted">{item.label}</span>
            <span className="font-medium">{format ? format(item.value) : item.value}</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-line/60">
            <div className="h-full rounded-full" style={{ width: `${(item.value / max) * 100}%`, background: tone }} />
          </div>
        </div>
      ))}
    </div>
  );
}

/** Simple vertical bars — audience growth per platform. */
export function VBarChart({ items, height = 150 }: { items: { label: string; value: number; color: string }[]; height?: number }) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <div className="flex items-end gap-4" style={{ height }}>
      {items.map((it) => (
        <div key={it.label} className="flex h-full flex-1 flex-col items-center justify-end gap-2">
          <div className="text-[11px] font-medium text-muted">+{it.value.toLocaleString()}</div>
          <div className="w-full rounded-t-md transition-all" style={{ height: `${(it.value / max) * 100}%`, background: `linear-gradient(180deg, ${it.color}, ${it.color}55)` }} />
          <div className="text-[11px] text-muted">{it.label}</div>
        </div>
      ))}
    </div>
  );
}

/** Thin progress ring used for publish success rate. */
export function Ring({ value, size = 74, stroke = 7, label }: { value: number; size?: number; stroke?: number; label?: string }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative inline-grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="hsl(var(--line))" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="hsl(var(--success))"
          strokeWidth={stroke}
          strokeDasharray={c}
          strokeDashoffset={c * (1 - value)}
          strokeLinecap="round"
        />
      </svg>
      <span className="absolute text-xs font-semibold">{label ?? `${Math.round(value * 100)}%`}</span>
    </div>
  );
}
