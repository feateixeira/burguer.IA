import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { formatCurrency, formatNumber } from "./format";

interface MonthGoalsProps {
  establishment: any;
  monthlyTotals: { revenue: number; orders: number };
  newCustomers: number;
}

/** Andamento das metas do mês. Só aparece para as metas preenchidas em Configurações. */
export function MonthGoals({ establishment, monthlyTotals, newCustomers }: MonthGoalsProps) {
  const money = (value: number) => `R$ ${formatCurrency(value)}`;
  const goals = [
    { label: "Faturamento", current: monthlyTotals.revenue, goal: Number(establishment?.monthly_goal) || 0, format: money },
    { label: "Pedidos", current: monthlyTotals.orders, goal: Number(establishment?.monthly_orders_goal) || 0, format: formatNumber },
    { label: "Clientes novos", current: newCustomers, goal: Number(establishment?.monthly_customers_goal) || 0, format: formatNumber },
  ].filter((item) => item.goal > 0);

  if (!goals.length) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Metas do mês</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-6 md:grid-cols-3">
        {goals.map(({ label, current, goal, format }) => {
          const percent = (current / goal) * 100;
          return (
            <div key={label}>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-sm font-medium">{label}</span>
                <span className="font-display text-lg font-semibold">{percent.toFixed(0)}%</span>
              </div>
              <Progress value={Math.min(percent, 100)} className="mt-2" aria-label={label} />
              <p className="mt-2 text-sm text-muted-foreground">
                {format(current)} de {format(goal)}
              </p>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
