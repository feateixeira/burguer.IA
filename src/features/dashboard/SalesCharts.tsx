import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Line, PieChart, Pie, Cell, Area, ComposedChart, Legend } from "recharts";
import { Package, MoreHorizontal } from "lucide-react";
import { formatCurrency } from "./format";
import type { DashboardData } from "./loadDashboardData";

interface SalesChartsProps {
  dashboardData: DashboardData;
}

/** Gráfico de vendas dos últimos meses e distribuição por categoria. */
export function SalesCharts({ dashboardData }: SalesChartsProps) {
  return (
    <div className="grid gap-6 lg:grid-cols-7">
      {/* Main Sales Chart */}
      <Card className="lg:col-span-4 card-dense">
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            Análise de Vendas
            <div className="flex space-x-2">
              <Badge variant="outline">Últimos 3 meses</Badge>
              <Button variant="ghost" size="sm">
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </div>
          </CardTitle>
        </CardHeader>
        <CardContent className="pl-2">
          <ResponsiveContainer width="100%" height={380}>
            <ComposedChart data={dashboardData.salesData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="colorVendas" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.8}/>
                  <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0.1}/>
                </linearGradient>
                <linearGradient id="colorPedidos" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.9}/>
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0.2}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" opacity={0.3} />
              <XAxis 
                dataKey="name" 
                stroke="#6b7280"
                fontSize={11}
                tickLine={false}
                axisLine={false}
                tickMargin={8}
              />
              <YAxis
                yAxisId="vendas"
                stroke="#6b7280"
                fontSize={11}
                tickLine={false}
                axisLine={false}
                tickFormatter={(value) => `R$ ${(value / 1000).toFixed(0)}k`}
                width={60}
              />
              <YAxis
                yAxisId="pedidos"
                orientation="right"
                stroke="#6b7280"
                fontSize={11}
                tickLine={false}
                axisLine={false}
                width={50}
              />
              <Tooltip 
                contentStyle={{
                  backgroundColor: 'hsl(var(--background))',
                  border: '1px solid hsl(var(--border))',
                  borderRadius: '8px',
                  padding: '12px',
                  boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)'
                }}
                formatter={(value: any, name: string) => {
                  // Formatar valores monetários
                  if (name === 'vendas' || name === 'meta') {
                    return [`R$ ${value.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, 
                      name === 'vendas' ? 'FATURAMENTO' : 'META MENSAL'];
                  }
                  // Formatar pedidos
                  if (name === 'pedidos') {
                    return [value, 'META PEDIDOS'];
                  }
                  return [value, name];
                }}
              />
              <Legend 
                wrapperStyle={{ paddingTop: '20px' }}
                iconType="circle"
              />
              {/* Barra Verde: Faturamento/Vendas */}
              <Bar 
                yAxisId="vendas"
                dataKey="vendas" 
                fill="url(#colorPedidos)"
                radius={[4, 4, 0, 0]}
                name="Vendas"
              />
              {/* Linha Laranja: Pedidos */}
              <Area 
                yAxisId="pedidos"
                type="monotone" 
                dataKey="pedidos" 
                stroke="hsl(var(--primary))" 
                strokeWidth={2}
                fill="url(#colorVendas)"
                name="Pedidos"
              />
              {/* Linha Pontilhada Roxa: Meta de Faturamento */}
              <Line 
                yAxisId="vendas"
                type="monotone" 
                dataKey="meta" 
                stroke="#8b5cf6" 
                strokeWidth={2}
                strokeDasharray="5 5"
                dot={{ fill: '#8b5cf6', r: 4 }}
                name="Meta"
              />
            </ComposedChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Category Distribution */}
      <Card className="lg:col-span-3 card-dense">
        <CardHeader>
          <CardTitle>Vendas por Categoria</CardTitle>
          <CardDescription>
            Distribuição do faturamento por tipo de produto
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={280}>
            <PieChart>
              <defs>
                {dashboardData.categoryData.map((entry, index) => (
                  <linearGradient key={`gradient-${index}`} id={`gradient-${index}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={entry.color} stopOpacity={0.9}/>
                    <stop offset="95%" stopColor={entry.color} stopOpacity={0.6}/>
                  </linearGradient>
                ))}
              </defs>
              <Pie
                data={dashboardData.categoryData}
                cx="50%"
                cy="50%"
                labelLine={false}
                outerRadius={90}
                innerRadius={40}
                fill="#8884d8"
                dataKey="value"
                label={({ name, percent, value }) => 
                  dashboardData.categoryData.some(item => item.value > 0) && value > 0
                    ? `${name}\n${(percent * 100).toFixed(0)}%` 
                    : ''
                }
                labelStyle={{ fontSize: '11px', fontWeight: 500 }}
              >
                {dashboardData.categoryData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={`url(#gradient-${index})`} stroke={entry.color} strokeWidth={2} />
                ))}
              </Pie>
              <Tooltip 
                contentStyle={{
                  backgroundColor: 'hsl(var(--background))',
                  border: '1px solid hsl(var(--border))',
                  borderRadius: '8px',
                  padding: '12px',
                  boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)'
                }}
                formatter={(value: any) => [`R$ ${value.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, 'Vendas']} 
              />
            </PieChart>
          </ResponsiveContainer>
          {dashboardData.categoryData.every(item => item.value === 0) && (
            <div className="text-center py-4 text-muted-foreground">
              <Package className="h-8 w-8 mx-auto mb-2 opacity-50" />
              <p className="text-sm">Nenhuma venda por categoria</p>
            </div>
          )}
          <div className="mt-4 space-y-2">
            {dashboardData.categoryData.map((category, index) => (
              <div key={index} className="flex items-center justify-between text-sm">
                <div className="flex items-center">
                  <div 
                    className="w-3 h-3 rounded-full mr-2" 
                    style={{ backgroundColor: category.color }}
                  />
                  {category.name}
                </div>
                <span className="font-medium">R$ {formatCurrency(category.value)}</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
