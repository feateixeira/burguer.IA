import { Link } from "react-router-dom";
import { Card } from "@/components/ui/card";
import { formatCurrency, formatNumber } from "./format";
import type { DashboardData } from "./loadDashboardData";

interface KpiCardsProps {
  dashboardData: DashboardData;
  establishment: any;
  timeRange: string;
  activeProductsCount: number;
}

const GOAL_FIELD: Record<string, string> = { hoje: "daily_goal", semana: "weekly_goal", mes: "monthly_goal" };
const PERIOD_LABEL: Record<string, string> = { hoje: "hoje", semana: "nos últimos 7 dias", mes: "neste mês", custom: "no período" };

function Stat({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <Card className="flex flex-col justify-between gap-4 p-5">
      <p className="text-sm text-muted-foreground">{label}</p>
      <div>
        <p className="font-display text-3xl font-semibold tracking-tight">{value}</p>
        <p className="mt-1 text-sm text-muted-foreground">{hint}</p>
      </div>
    </Card>
  );
}

/** Números do período: faturamento com a meta em destaque, pedidos, ticket e clientes. */
export function KpiCards({ dashboardData, establishment, timeRange, activeProductsCount }: KpiCardsProps) {
  const goal = Number(establishment?.[GOAL_FIELD[timeRange]]) || 0;
  const reached = goal > 0 ? (dashboardData.totalRevenue / goal) * 100 : 0;
  const period = PERIOD_LABEL[timeRange] ?? PERIOD_LABEL.custom;

  return (
    <div className="grid gap-4 sm:grid-cols-3 xl:grid-cols-[1.6fr_1fr_1fr_1fr]">
      <section className="flex flex-col justify-between gap-6 rounded-2xl bg-sidebar p-6 text-sidebar-accent-foreground sm:col-span-3 xl:col-span-1">
        <div>
          <p className="text-sm text-sidebar-foreground">Faturamento {period}</p>
          <p className="mt-2 font-display text-4xl font-semibold tracking-tight sm:text-[2.75rem] sm:leading-none">
            R$ {formatCurrency(dashboardData.totalRevenue)}
          </p>
        </div>
        {goal > 0 ? (
          <div>
            <div className="h-2 overflow-hidden rounded bg-sidebar-border">
              <div className="h-2 rounded bg-highlight" style={{ width: `${Math.min(reached, 100)}%` }} />
            </div>
            <p className="mt-2 text-sm text-sidebar-foreground">
              {reached.toFixed(0)}% da meta de R$ {formatCurrency(goal)}
            </p>
          </div>
        ) : (
          timeRange !== "custom" && (
            <Link to="/settings" className="text-sm text-highlight underline-offset-4 hover:underline">
              Definir uma meta de vendas
            </Link>
          )
        )}
      </section>
      <Stat label={`Pedidos ${period}`} value={formatNumber(dashboardData.totalOrders)} hint={`${formatNumber(activeProductsCount)} produtos ativos`} />
      <Stat label="Ticket médio" value={`R$ ${formatCurrency(dashboardData.averageTicket)}`} hint="por pedido" />
      <Stat label="Clientes novos" value={formatNumber(dashboardData.totalCustomers)} hint="cadastrados neste mês" />
    </div>
  );
}
