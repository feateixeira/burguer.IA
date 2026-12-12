import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line, Area, Legend } from "recharts";
import { Clock, Package, Target, Zap, Activity, CheckCircle } from "lucide-react";
import { formatCurrency, formatNumber } from "./format";
import type { DashboardData } from "./loadDashboardData";

interface PerformanceMetricsProps {
  dashboardData: DashboardData;
  establishment: any;
  monthlyTotals: { revenue: number; orders: number };
  activeProductsCount: number;
}

/** Meta do mês, horários de pico, comparação semanal e motoboys. */
export function PerformanceMetrics({ dashboardData, establishment, monthlyTotals, activeProductsCount }: PerformanceMetricsProps) {
  return (
    <div className="grid gap-6 lg:grid-cols-4">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center">
            <Target className="h-4 w-4 mr-2" />
            Metas do Mês
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span>Faturamento</span>
              <span>R$ {formatCurrency(monthlyTotals.revenue)} / R$ {formatCurrency(establishment?.monthly_goal || 0)}</span>
            </div>
            <Progress 
              value={establishment?.monthly_goal && establishment.monthly_goal > 0 
                ? Math.min((monthlyTotals.revenue / establishment.monthly_goal) * 100, 100) 
                : 0
              } 
              className="h-2" 
            />
            <p className="text-xs text-muted-foreground">
              {establishment?.monthly_goal && establishment.monthly_goal > 0 
                ? ((monthlyTotals.revenue / establishment.monthly_goal) * 100).toFixed(1) 
                : 0}% da meta
            </p>
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span>Pedidos</span>
              <span>{formatNumber(monthlyTotals.orders)} / {formatNumber(establishment?.monthly_orders_goal || 0)}</span>
            </div>
            <Progress 
              value={establishment?.monthly_orders_goal && establishment.monthly_orders_goal > 0 
                ? Math.min((monthlyTotals.orders / establishment.monthly_orders_goal) * 100, 100) 
                : 0
              } 
              className="h-2" 
            />
            <p className="text-xs text-muted-foreground">
              {establishment?.monthly_orders_goal && establishment.monthly_orders_goal > 0 
                ? ((monthlyTotals.orders / establishment.monthly_orders_goal) * 100).toFixed(1) 
                : 0}% da meta
            </p>
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span>Novos Clientes</span>
              <span>{formatNumber(dashboardData.totalCustomers)} / {formatNumber(establishment?.monthly_customers_goal || 0)}</span>
            </div>
            <Progress 
              value={establishment?.monthly_customers_goal && establishment.monthly_customers_goal > 0 
                ? Math.min((dashboardData.totalCustomers / establishment.monthly_customers_goal) * 100, 100) 
                : 0
              } 
              className="h-2" 
            />
            <p className="text-xs text-muted-foreground">
              {establishment?.monthly_customers_goal && establishment.monthly_customers_goal > 0 
                ? ((dashboardData.totalCustomers / establishment.monthly_customers_goal) * 100).toFixed(1) 
                : 0}% da meta
            </p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center">
            <Clock className="h-4 w-4 mr-2" />
            Horários de Pico
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={180}>
            <LineChart data={dashboardData.dailyData} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="colorValor" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.8}/>
                  <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0.1}/>
                </linearGradient>
                <linearGradient id="colorPedidosLine" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.8}/>
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0.1}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" opacity={0.3} />
              <XAxis 
                dataKey="hora" 
                fontSize={10}
                tickLine={false}
                axisLine={false}
                stroke="#6b7280"
              />
              <YAxis hide />
              <Tooltip 
                contentStyle={{
                  backgroundColor: 'hsl(var(--background))',
                  border: '1px solid hsl(var(--border))',
                  borderRadius: '8px',
                  padding: '10px',
                  boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)'
                }}
                formatter={(value: any, name: string) => [
                  name === 'valor' ? `R$ ${value.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : value,
                  name === 'valor' ? 'Vendas' : 'Pedidos'
                ]}
              />
              <Area
                type="monotone"
                dataKey="valor"
                stroke="hsl(var(--primary))"
                strokeWidth={2}
                fill="url(#colorValor)"
              />
              <Line 
                type="monotone" 
                dataKey="pedidos" 
                stroke="#10b981" 
                strokeWidth={2}
                dot={{ fill: '#10b981', r: 4, strokeWidth: 2, stroke: '#fff' }}
                activeDot={{ r: 6 }}
              />
            </LineChart>
          </ResponsiveContainer>
          {dashboardData.dailyData.every(item => item.valor === 0) && (
            <div className="text-center py-4 text-muted-foreground">
              <Activity className="h-6 w-6 mx-auto mb-2 opacity-50" />
              <p className="text-xs">Nenhuma atividade registrada</p>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center">
            <Zap className="h-4 w-4 mr-2" />
            Status Operacional
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <CheckCircle className="h-4 w-4 text-green-500" />
              <span className="text-sm">Sistema Online</span>
            </div>
            <Badge variant="secondary" className="bg-green-100 text-green-700">
              Ativo
            </Badge>
          </div>
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <Package className="h-4 w-4 text-blue-500" />
              <span className="text-sm">Produtos Ativos</span>
            </div>
            <Badge variant="secondary">
              {formatNumber(activeProductsCount)}
            </Badge>
          </div>
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <Clock className="h-4 w-4 text-orange-500" />
              <span className="text-sm">Último Backup</span>
            </div>
            <span className="text-xs text-muted-foreground">
              Agora
            </span>
          </div>
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <Activity className="h-4 w-4 text-purple-500" />
              <span className="text-sm">Performance</span>
            </div>
            <Badge variant="outline" className="bg-green-50 text-green-700">
              Excelente
            </Badge>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center">
            <BarChart className="h-4 w-4 mr-2" />
            Comparativo Semanal
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={180}>
            <BarChart data={dashboardData.weeklyComparison} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="colorAtual" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.9}/>
                  <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0.5}/>
                </linearGradient>
                <linearGradient id="colorAnterior" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#cbd5e1" stopOpacity={0.8}/>
                  <stop offset="95%" stopColor="#cbd5e1" stopOpacity={0.4}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" opacity={0.3} />
              <XAxis 
                dataKey="day" 
                fontSize={10}
                tickLine={false}
                axisLine={false}
                stroke="#6b7280"
              />
              <YAxis hide />
              <Tooltip 
                contentStyle={{
                  backgroundColor: 'hsl(var(--background))',
                  border: '1px solid hsl(var(--border))',
                  borderRadius: '8px',
                  padding: '10px',
                  boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)'
                }}
                formatter={(value: any, name: string) => [
                  `R$ ${value.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
                  name === 'atual' ? 'Semana Atual' : 'Semana Anterior'
                ]}
              />
              <Legend 
                wrapperStyle={{ paddingTop: '10px' }}
                iconType="circle"
              />
              <Bar dataKey="anterior" fill="url(#colorAnterior)" radius={[4, 4, 0, 0]} name="Semana Anterior" />
              <Bar dataKey="atual" fill="url(#colorAtual)" radius={[4, 4, 0, 0]} name="Semana Atual" />
            </BarChart>
          </ResponsiveContainer>
          {dashboardData.weeklyComparison.every(item => item.atual === 0 && item.anterior === 0) && (
            <div className="text-center py-4 text-muted-foreground">
              <BarChart className="h-6 w-6 mx-auto mb-2 opacity-50" />
              <p className="text-xs">Dados insuficientes</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
