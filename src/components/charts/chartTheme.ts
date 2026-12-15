/**
 * Aparência comum dos gráficos. A ordem das cores foi validada para
 * daltonismo: use sempre a partir da primeira, sem pular nem repetir.
 */
export const CHART_COLORS = ["#0f8a63", "#d99000", "#2a78d6"] as const;

/** Série de comparação (ex.: semana anterior). */
export const CHART_MUTED = "hsl(var(--input))";

export const axisProps = {
  fontSize: 12,
  tickLine: false,
  axisLine: false,
  tickMargin: 8,
  stroke: "hsl(var(--muted-foreground))",
} as const;

export const gridProps = { vertical: false, stroke: "hsl(var(--border))" } as const;

export const tooltipProps = {
  cursor: { fill: "hsl(var(--accent))" },
  contentStyle: {
    backgroundColor: "hsl(var(--popover))",
    border: "1px solid hsl(var(--border))",
    borderRadius: "0.75rem",
    boxShadow: "0 10px 24px -10px hsl(165 40% 10% / 0.25)",
    fontSize: "0.8125rem",
  },
  itemStyle: { color: "hsl(var(--foreground))" },
  labelStyle: { fontWeight: 600, color: "hsl(var(--foreground))" },
} as const;

export const compactMoney = (value: number) =>
  `R$ ${value.toLocaleString("pt-BR", { notation: "compact", maximumFractionDigits: 1 })}`.replace(/\s/g, "\u00a0");
