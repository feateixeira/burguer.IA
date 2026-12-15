interface BarListProps {
  items: { name: string; value: number }[];
  format: (value: number) => string;
}

/** Ranking em barras horizontais, com valor e participação ao lado do nome. */
export function BarList({ items, format }: BarListProps) {
  const sorted = [...items].sort((a, b) => b.value - a.value);
  const total = sorted.reduce((sum, item) => sum + item.value, 0);
  const max = sorted[0]?.value || 1;
  return (
    <ul className="space-y-4">
      {sorted.map((item) => (
        <li key={item.name}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="truncate font-medium">{item.name}</span>
            <span className="shrink-0 tabular-nums">
              {format(item.value)}
              <span className="ml-2 inline-block w-9 text-right text-muted-foreground">
                {total > 0 ? Math.round((item.value / total) * 100) : 0}%
              </span>
            </span>
          </div>
          <div className="mt-1.5 h-2 rounded bg-secondary">
            <div className="h-2 rounded bg-primary" style={{ width: `${Math.max((item.value / max) * 100, 1)}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
