import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { DollarSign, ShoppingCart, Users, Target, CheckCircle, Gift } from "lucide-react";
import { formatCurrency, formatNumber } from "./format";
import type { DashboardData } from "./loadDashboardData";

interface KpiCardsProps {
  dashboardData: DashboardData;
  establishment: any;
  timeRange: string;
  customRange: { start: string; end: string } | null;
}

/** Cards de faturamento, pedidos, ticket médio e clientes do período. */
export function KpiCards({ dashboardData, establishment, timeRange, customRange }: KpiCardsProps) {
  return (
    <div className="grid gap-4 lg:grid-cols-4">
      <Card className="border-l-4 border-l-primary card-dense shadow-sm hover:shadow-md transition-shadow">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">
            Faturamento {timeRange === 'custom' && customRange ? 'no Período' : timeRange === 'hoje' ? 'Hoje' : timeRange === 'semana' ? 'na Semana' : 'no Mês'}
          </CardTitle>
          <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
            <DollarSign className="h-5 w-5 text-primary" />
          </div>
        </CardHeader>
        <CardContent>
          <div className="text-3xl font-bold mb-2">R$ {formatCurrency(dashboardData.totalRevenue)}</div>
          {establishment?.daily_goal && establishment.daily_goal > 0 && (
            <>
              <Progress 
                value={Math.min((dashboardData.totalRevenue / (timeRange === 'hoje' ? establishment.daily_goal : timeRange === 'semana' ? establishment.weekly_goal || 1 : establishment.monthly_goal || 1)) * 100, 100)} 
                className="mt-3 h-2.5" 
              />
              <p className="text-xs text-muted-foreground mt-2">
                Meta: R$ {formatCurrency(timeRange === 'hoje' ? establishment?.daily_goal || 0 : timeRange === 'semana' ? establishment?.weekly_goal || 0 : establishment?.monthly_goal || 0)}
              </p>
            </>
          )}
        </CardContent>
      </Card>
      
      <Card className="border-l-4 border-l-blue-500 card-dense shadow-sm hover:shadow-md transition-shadow">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">
            Pedidos {timeRange === 'custom' && customRange ? 'no Período' : timeRange === 'hoje' ? 'Hoje' : timeRange === 'semana' ? 'na Semana' : 'no Mês'}
          </CardTitle>
          <div className="h-10 w-10 rounded-full bg-blue-500/10 flex items-center justify-center">
            <ShoppingCart className="h-5 w-5 text-blue-500" />
          </div>
        </CardHeader>
        <CardContent>
          <div className="text-3xl font-bold mb-2">{formatNumber(dashboardData.totalOrders)}</div>
          <div className="flex space-x-2 mt-3">
            <Badge variant="secondary" className="text-xs bg-green-50 text-green-700 border-green-200">
              <CheckCircle className="h-3 w-3 mr-1" />
              {formatNumber(dashboardData.totalOrders)} Concluídos
            </Badge>
          </div>
        </CardContent>
      </Card>
      
      <Card className="border-l-4 border-l-green-500 card-dense shadow-sm hover:shadow-md transition-shadow">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">
            Ticket Médio
          </CardTitle>
          <div className="h-10 w-10 rounded-full bg-green-500/10 flex items-center justify-center">
            <Target className="h-5 w-5 text-green-500" />
          </div>
        </CardHeader>
        <CardContent>
          <div className="text-3xl font-bold mb-2">R$ {formatCurrency(dashboardData.averageTicket)}</div>
          <div className="mt-3">
            <p className="text-xs text-muted-foreground">
              Baseado em {formatNumber(dashboardData.totalOrders)} {dashboardData.totalOrders === 1 ? 'pedido' : 'pedidos'}
            </p>
          </div>
        </CardContent>
      </Card>
      
      <Card className="border-l-4 border-l-orange-500 card-dense shadow-sm hover:shadow-md transition-shadow">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">
            Clientes
          </CardTitle>
          <div className="h-10 w-10 rounded-full bg-orange-500/10 flex items-center justify-center">
            <Users className="h-5 w-5 text-orange-500" />
          </div>
        </CardHeader>
        <CardContent>
          <div className="text-3xl font-bold mb-2">{formatNumber(dashboardData.totalCustomers)}</div>
          <div className="flex space-x-2 mt-3">
            <Badge variant="outline" className="text-xs">
              <Gift className="h-3 w-3 mr-1" />
              {formatNumber(dashboardData.totalCustomers)} {dashboardData.totalCustomers === 1 ? 'Cliente' : 'Clientes'}
            </Badge>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
