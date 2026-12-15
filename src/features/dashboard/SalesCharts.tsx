import { Bar, BarChart, CartesianGrid, Legend, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { BarList } from "@/components/charts/BarList";
import { CHART_COLORS, CHART_MUTED, axisProps, compactMoney, gridProps, tooltipProps } from "@/components/charts/chartTheme";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency } from "./format";
import type { DashboardData } from "./loadDashboardData";

const money = (value: number) => `R$ ${formatCurrency(value)}`;

function Empty({ children }: { children: string }) {
  return <p className="flex h-[240px] items-center justify-center text-sm text-muted-foreground">{children}</p>;
}

/** Semana atual x anterior, categorias, horários de pico e últimos meses. */
export function SalesCharts({ dashboardData, monthlyGoal }: { dashboardData: DashboardData; monthlyGoal: number }) {
  const { weeklyComparison, categoryData, dailyData, salesData } = dashboardData;
  const categories = categoryData.filter((item) => item.value > 0);

  return (
    <div className="grid gap-4 xl:grid-cols-5">
      <Card className="xl:col-span-3">
        <CardHeader>
          <CardTitle>Vendas da semana</CardTitle>
          <CardDescription>Dia a dia, comparado com a semana passada</CardDescription>
        </CardHeader>
        <CardContent>
          {weeklyComparison.some((day) => day.atual > 0 || day.anterior > 0) ? (
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={weeklyComparison} barGap={2} barCategoryGap="28%" margin={{ top: 8, right: 0, left: 0, bottom: 0 }}>
                <CartesianGrid {...gridProps} />
                <XAxis dataKey="day" {...axisProps} />
                <YAxis {...axisProps} width={68} tickFormatter={compactMoney} />
                <Tooltip {...tooltipProps} formatter={(value: number, name: string) => [money(value), name]} />
                <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 13, paddingTop: 12 }} formatter={(v) => <span className="text-foreground">{v}</span>} />
                <Bar dataKey="anterior" name="Semana passada" fill={CHART_MUTED} radius={[4, 4, 0, 0]} maxBarSize={28} />
                <Bar dataKey="atual" name="Esta semana" fill={CHART_COLORS[0]} radius={[4, 4, 0, 0]} maxBarSize={28} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <Empty>Nenhuma venda nas últimas duas semanas</Empty>
          )}
        </CardContent>
      </Card>

      <Card className="xl:col-span-2">
        <CardHeader>
          <CardTitle>Vendas por categoria</CardTitle>
          <CardDescription>Participação no faturamento do período</CardDescription>
        </CardHeader>
        <CardContent>
          {categories.length > 0 ? <BarList items={categories} format={money} /> : <Empty>Nenhuma venda no período</Empty>}
        </CardContent>
      </Card>

      <Card className="xl:col-span-3">
        <CardHeader>
          <CardTitle>Horários de pico</CardTitle>
          <CardDescription>Quanto a loja vende em cada hora</CardDescription>
        </CardHeader>
        <CardContent>
          {dailyData.some((hour) => hour.valor > 0) ? (
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={dailyData} barCategoryGap="20%" margin={{ top: 8, right: 0, left: 0, bottom: 0 }}>
                <CartesianGrid {...gridProps} />
                <XAxis dataKey="hora" {...axisProps} />
                <YAxis {...axisProps} width={68} tickFormatter={compactMoney} />
                <Tooltip
                  {...tooltipProps}
                  formatter={(value: number, _name: string, entry: any) => [`${money(value)} em ${entry.payload.pedidos} pedidos`, "Vendas"]}
                />
                <Bar dataKey="valor" fill={CHART_COLORS[0]} radius={[4, 4, 0, 0]} maxBarSize={36} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <Empty>Nenhuma venda registrada ainda</Empty>
          )}
        </CardContent>
      </Card>

      <Card className="xl:col-span-2">
        <CardHeader>
          <CardTitle>Últimos três meses</CardTitle>
          <CardDescription>{monthlyGoal > 0 ? `A linha marca a meta de ${money(monthlyGoal)}` : "Faturamento por mês"}</CardDescription>
        </CardHeader>
        <CardContent>
          {salesData.some((month) => month.vendas > 0) ? (
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={salesData} margin={{ top: 8, right: 0, left: 0, bottom: 0 }}>
                <CartesianGrid {...gridProps} />
                <XAxis dataKey="name" {...axisProps} />
                <YAxis {...axisProps} width={68} tickFormatter={compactMoney} domain={[0, (max: number) => Math.max(max, monthlyGoal)]} />
                <Tooltip
                  {...tooltipProps}
                  formatter={(value: number, _name: string, entry: any) => [`${money(value)} em ${entry.payload.pedidos} pedidos`, "Vendas"]}
                />
                <Bar dataKey="vendas" fill={CHART_COLORS[0]} radius={[4, 4, 0, 0]} maxBarSize={56} />
                {monthlyGoal > 0 && <ReferenceLine y={monthlyGoal} stroke={CHART_COLORS[1]} strokeWidth={2} strokeDasharray="6 4" />}
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <Empty>Nenhuma venda nos últimos meses</Empty>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
