import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";
import { BarList } from "@/components/charts/BarList";
import { CHART_COLORS, axisProps, compactMoney, gridProps, tooltipProps } from "@/components/charts/chartTheme";
import { formatCurrency } from "@/utils/currency";
import { Button } from "@/components/ui/button";
import { Download, TrendingUp, TrendingDown } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

interface FixedCost {
  id: string;
  name: string;
  amount: number;
  recurrence: 'monthly' | 'yearly' | 'one_time';
}

interface Ingredient {
  id: string;
  name: string;
  unit_cost: number;
  total_cost: number;
}

interface Product {
  id: string;
  name: string;
  price: number;
  variable_cost: number;
  profit_margin: number;
  suggested_price: number;
}

interface CostsDashboardProps {
  fixedCosts: FixedCost[];
  ingredients: Ingredient[];
  establishmentId: string | null;
}

export const CostsDashboard = ({ fixedCosts, ingredients, establishmentId }: CostsDashboardProps) => {
  const [products, setProducts] = useState<Product[]>([]);

  useEffect(() => {
    if (establishmentId) {
      loadProducts();
    }
  }, [establishmentId]);

  const loadProducts = async () => {
    if (!establishmentId) return;

    try {
      const { data, error } = await supabase
        .from('products')
        .select('id, name, price, variable_cost, profit_margin, suggested_price')
        .eq('establishment_id', establishmentId)
        .eq('active', true);

      if (error) throw error;
      setProducts(data || []);
    } catch (error) {
      console.error('Error loading products:', error);
    }
  };

  // Calculate monthly fixed costs
  const monthlyFixedCosts = fixedCosts.reduce((sum, cost) => {
    if (cost.recurrence === 'monthly') return sum + cost.amount;
    if (cost.recurrence === 'yearly') return sum + (cost.amount / 12);
    return sum;
  }, 0);

  // Calculate total invested in ingredients
  const totalIngredientsInvestment = ingredients.reduce((sum, ingredient) => 
    sum + ingredient.total_cost, 0
  );

  // Prepare data for pie chart (Fixed Costs breakdown)
  const fixedCostsPieData = fixedCosts.map(cost => ({
    name: cost.name,
    value: cost.recurrence === 'monthly' ? cost.amount : 
           cost.recurrence === 'yearly' ? cost.amount / 12 : 0
  })).filter(item => item.value > 0);

  // Prepare data for bar chart (Product profitability)
  const productProfitabilityData = products
    .filter(p => p.variable_cost > 0)
    .map(product => {
      const profit = product.price - product.variable_cost;
      const profitMargin = product.price > 0 ? (profit / product.price) * 100 : 0;
      
      return {
        name: product.name.length > 15 ? product.name.substring(0, 15) + '...' : product.name,
        currentPrice: product.price,
        variableCost: product.variable_cost,
        suggestedPrice: product.suggested_price,
        profit: profit,
        profitMargin: profitMargin
      };
    })
    .sort((a, b) => b.profitMargin - a.profitMargin);

  // Most profitable and least profitable products
  const mostProfitable = productProfitabilityData[0];
  const leastProfitable = productProfitabilityData[productProfitabilityData.length - 1];

  const exportReport = () => {
    const reportData = {
      summary: {
        monthlyFixedCosts,
        totalIngredientsInvestment,
        totalProducts: products.length,
        productsWithCosts: products.filter(p => p.variable_cost > 0).length
      },
      fixedCosts,
      ingredients,
      products,
      generatedAt: new Date().toISOString()
    };

    const dataStr = JSON.stringify(reportData, null, 2);
    const dataUri = 'data:application/json;charset=utf-8,'+ encodeURIComponent(dataStr);
    
    const exportFileDefaultName = `costs-report-${new Date().toISOString().split('T')[0]}.json`;
    
    const linkElement = document.createElement('a');
    linkElement.setAttribute('href', dataUri);
    linkElement.setAttribute('download', exportFileDefaultName);
    linkElement.click();
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold">Resumo dos custos</h2>
        <Button onClick={exportReport} variant="outline">
          <Download className="h-4 w-4 mr-2" />
          Exportar Relatório
        </Button>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Fixed Costs Pie Chart */}
        <Card>
          <CardHeader>
            <CardTitle>Distribuição dos Custos Fixos</CardTitle>
          </CardHeader>
          <CardContent>
            {fixedCostsPieData.length > 0 ? (
              <BarList items={fixedCostsPieData} format={formatCurrency} />
            ) : (
              <div className="flex items-center justify-center h-[300px] text-muted-foreground">
                Nenhum custo fixo cadastrado
              </div>
            )}
          </CardContent>
        </Card>

        {/* Product Profitability Bar Chart */}
        <Card>
          <CardHeader>
            <CardTitle>Rentabilidade dos Produtos</CardTitle>
          </CardHeader>
          <CardContent>
            {productProfitabilityData.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={productProfitabilityData.slice(0, 8)}>
                  <CartesianGrid {...gridProps} />
                  <XAxis 
                    dataKey="name" 
                    {...axisProps}
                    angle={-45}
                    textAnchor="end"
                    height={80}
                  />
                  <YAxis {...axisProps} width={64} tickFormatter={compactMoney} />
                  <Tooltip
                    {...tooltipProps}
                    formatter={(value: number, name: string) => {
                      if (name === 'profitMargin') return [`${value.toFixed(1)}%`, 'Margem de Lucro'];
                      return [formatCurrency(value), name];
                    }}
                  />
                  <Legend />
                  <Bar dataKey="currentPrice" fill={CHART_COLORS[0]} radius={[4, 4, 0, 0]} name="Preço atual" />
                  <Bar dataKey="variableCost" fill={CHART_COLORS[1]} radius={[4, 4, 0, 0]} name="Custo variável" />
                  <Bar dataKey="suggestedPrice" fill={CHART_COLORS[2]} radius={[4, 4, 0, 0]} name="Preço sugerido" />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-[300px] text-muted-foreground">
                Configure os custos dos produtos primeiro
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Top/Bottom Performers */}
      {productProfitabilityData.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {mostProfitable && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <TrendingUp className="h-5 w-5 mr-2 text-success" />
                  Produto Mais Rentável
                </CardTitle>
              </CardHeader>
              <CardContent>
                <h3 className="text-lg font-semibold mb-2">{mostProfitable.name}</h3>
                <div className="space-y-1 text-sm">
                  <div className="flex justify-between">
                    <span>Preço atual:</span>
                    <span>{formatCurrency(mostProfitable.currentPrice)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Custo variável:</span>
                    <span>{formatCurrency(mostProfitable.variableCost)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Lucro por unidade:</span>
                    <span className="text-success font-medium">{formatCurrency(mostProfitable.profit)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Margem de lucro:</span>
                    <span className="text-success font-bold">{mostProfitable.profitMargin.toFixed(1)}%</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {leastProfitable && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <TrendingDown className="h-5 w-5 mr-2 text-destructive" />
                  Produto Menos Rentável
                </CardTitle>
              </CardHeader>
              <CardContent>
                <h3 className="text-lg font-semibold mb-2">{leastProfitable.name}</h3>
                <div className="space-y-1 text-sm">
                  <div className="flex justify-between">
                    <span>Preço atual:</span>
                    <span>{formatCurrency(leastProfitable.currentPrice)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Custo variável:</span>
                    <span>{formatCurrency(leastProfitable.variableCost)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Lucro por unidade:</span>
                    <span className={`font-medium ${leastProfitable.profit >= 0 ? 'text-success' : 'text-destructive'}`}>
                      {formatCurrency(leastProfitable.profit)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Margem de lucro:</span>
                    <span className={`font-bold ${leastProfitable.profitMargin >= 0 ? 'text-success' : 'text-destructive'}`}>
                      {leastProfitable.profitMargin.toFixed(1)}%
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
};