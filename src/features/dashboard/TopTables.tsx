import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency, formatNumber } from "./format";
import type { DashboardData } from "./loadDashboardData";

interface Row {
  title: string;
  detail: string;
  value: number;
  extra?: ReactNode;
}

function ListCard({ title, href, rows, empty, ranked }: { title: string; href: string; rows: Row[]; empty: string; ranked?: boolean }) {
  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0">
        <CardTitle>{title}</CardTitle>
        <Button variant="ghost" size="sm" asChild>
          <Link to={href}>Ver todos</Link>
        </Button>
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">{empty}</p>
        ) : (
          <ol className="divide-y">
            {rows.map((row, index) => (
              <li key={index} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                {ranked && <span className="w-5 shrink-0 font-display font-semibold text-muted-foreground">{index + 1}</span>}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{row.title}</p>
                  <p className="truncate text-sm text-muted-foreground">{row.detail}</p>
                </div>
                <div className="shrink-0 space-y-1 text-right">
                  <p className="text-sm font-medium tabular-nums">R$ {formatCurrency(row.value)}</p>
                  {row.extra}
                </div>
              </li>
            ))}
          </ol>
        )}
      </CardContent>
    </Card>
  );
}

const STATUS: Record<string, { label: string; className: string }> = {
  completed: { label: "Concluído", className: "bg-success/10 text-success" },
  cancelled: { label: "Cancelado", className: "bg-destructive/10 text-destructive" },
};
const OPEN_STATUS = { label: "Em aberto", className: "bg-warning/10 text-warning" };

/** Produtos mais vendidos, melhores clientes e últimos pedidos. */
export function TopTables({ dashboardData }: { dashboardData: DashboardData }) {
  return (
    <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
      <ListCard
        title="Mais vendidos"
        href="/cadastros/products"
        empty="Nenhum produto vendido no período"
        ranked
        rows={dashboardData.topProducts.slice(0, 5).map((product) => ({
          title: product.name,
          detail: `${formatNumber(product.quantity)} vendidos`,
          value: product.revenue,
        }))}
      />
      <ListCard
        title="Melhores clientes"
        href="/cadastros/customers"
        empty="Nenhum cliente com pedidos ainda"
        ranked
        rows={dashboardData.topCustomers.slice(0, 5).map((customer) => ({
          title: customer.name,
          detail: [`${formatNumber(customer.orders)} ${customer.orders === 1 ? "pedido" : "pedidos"}`, customer.phone].filter(Boolean).join(" · "),
          value: customer.total,
        }))}
      />
      <ListCard
        title="Últimos pedidos"
        href="/orders"
        empty="Nenhum pedido no período"
        rows={dashboardData.recentOrders.slice(0, 5).map((order) => {
          const status = STATUS[order.status] ?? OPEN_STATUS;
          return {
            title: order.customer_name || "Cliente não informado",
            detail: `${order.order_number ? `#${order.order_number} · ` : ""}${new Date(order.created_at).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}`,
            value: Number(order.total_amount) || 0,
            extra: (
              <Badge variant="outline" className={`border-transparent ${status.className}`}>
                {status.label}
              </Badge>
            ),
          };
        })}
      />
    </div>
  );
}
