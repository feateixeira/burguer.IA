import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { DollarSign, ShoppingCart, Users, Target, Activity, Receipt } from "lucide-react";
import { formatCurrency, formatNumber } from "./format";
import type { DashboardData } from "./loadDashboardData";

interface RecentOrdersProps {
  dashboardData: DashboardData;
  navigate: (to: string) => void;
}

/** Pedidos recentes e métricas adicionais. */
export function RecentOrders({ dashboardData, navigate }: RecentOrdersProps) {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* Recent Orders */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span className="flex items-center">
              <Receipt className="h-4 w-4 mr-2" />
              Pedidos Recentes
            </span>
            <Button variant="ghost" size="sm" onClick={() => navigate("/pdv")}>
              Ver Todos
            </Button>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {dashboardData.recentOrders.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <ShoppingCart className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p className="font-medium">Nenhum pedido encontrado</p>
              <p className="text-sm">Os pedidos aparecerão aqui quando criados</p>
              <Button 
                className="mt-4" 
                onClick={() => navigate("/pdv")}
              >
                <ShoppingCart className="h-4 w-4 mr-2" />
                Criar Primeiro Pedido
              </Button>
            </div>
          ) : (
            <ScrollArea className="h-[500px] pr-4">
              <div className="space-y-4">
                {dashboardData.recentOrders.map((order, index) => (
                  <div key={index} className="flex items-center justify-between p-3 border rounded-lg hover:bg-muted/50 transition-colors">
                    <div className="flex items-center space-x-3">
                      <div className="flex-shrink-0">
                        <Receipt className="h-5 w-5 text-muted-foreground" />
                      </div>
                      <div>
                        <p className="font-medium">#{order.order_number}</p>
                        <p className="text-sm text-muted-foreground">
                          {order.customer_name || 'Cliente'} • {new Date(order.created_at).toLocaleDateString('pt-BR')}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-medium">R$ {formatCurrency(Number(order.total_amount) || 0)}</p>
                      <Badge variant={order.status === 'completed' ? 'default' : 'secondary'}>
                        {order.status === 'completed' ? 'Concluído' : 'Pendente'}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>
          )}
        </CardContent>
      </Card>

      {/* Additional Metrics */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center">
            <Activity className="h-4 w-4 mr-2" />
            Resumo do Período
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="flex items-center justify-between p-3 border rounded-lg">
              <div className="flex items-center space-x-3">
                <DollarSign className="h-5 w-5 text-green-500" />
                <span className="text-sm">Faturamento Total</span>
              </div>
              <span className="font-medium">R$ {formatCurrency(dashboardData.totalRevenue)}</span>
            </div>
            <div className="flex items-center justify-between p-3 border rounded-lg">
              <div className="flex items-center space-x-3">
                <ShoppingCart className="h-5 w-5 text-blue-500" />
                <span className="text-sm">Total de Pedidos</span>
              </div>
              <span className="font-medium">{formatNumber(dashboardData.totalOrders)}</span>
            </div>
            <div className="flex items-center justify-between p-3 border rounded-lg">
              <div className="flex items-center space-x-3">
                <Target className="h-5 w-5 text-orange-500" />
                <span className="text-sm">Ticket Médio</span>
              </div>
              <span className="font-medium">R$ {formatCurrency(dashboardData.averageTicket)}</span>
            </div>
            <div className="flex items-center justify-between p-3 border rounded-lg">
              <div className="flex items-center space-x-3">
                <Users className="h-5 w-5 text-purple-500" />
                <span className="text-sm">Total de Clientes</span>
              </div>
              <span className="font-medium">{formatNumber(dashboardData.totalCustomers)}</span>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
