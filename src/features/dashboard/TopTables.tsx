import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Users, Package, Star } from "lucide-react";
import { formatCurrency, formatNumber } from "./format";
import type { DashboardData } from "./loadDashboardData";

interface TopTablesProps {
  dashboardData: DashboardData;
  navigate: (to: string) => void;
}

/** Melhores clientes e produtos mais vendidos. */
export function TopTables({ dashboardData, navigate }: TopTablesProps) {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* Top Customers */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span className="flex items-center">
              <Users className="h-4 w-4 mr-2" />
              Top 5 Clientes
            </span>
            <Button variant="ghost" size="sm" onClick={() => navigate("/customers")}>
              Ver Todos
            </Button>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {dashboardData.topCustomers.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Users className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p className="font-medium">Nenhum cliente encontrado</p>
              <p className="text-sm">Os melhores clientes aparecerão aqui</p>
              <Button 
                className="mt-4" 
                variant="outline"
                onClick={() => navigate("/customers")}
              >
                <Users className="h-4 w-4 mr-2" />
                Gerenciar Clientes
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              {dashboardData.topCustomers.map((customer, index) => (
                <div key={index} className="flex items-center justify-between p-3 border rounded-lg">
                  <div className="flex items-center space-x-3">
                    <div className="flex-shrink-0">
                      <Users className="h-5 w-5 text-muted-foreground" />
                    </div>
                    <div>
                      <p className="font-medium">{customer.name}</p>
                      <p className="text-sm text-muted-foreground">
                        {formatNumber(customer.orders)} pedidos • {customer.phone}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-medium">R$ {formatCurrency(customer.total)}</p>
                    <Badge variant="outline">
                      #{index + 1}º lugar
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Top Products */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span className="flex items-center">
              <Star className="h-4 w-4 mr-2" />
              Top 5 Produtos
            </span>
            <Button variant="ghost" size="sm" onClick={() => navigate("/products")}>
              Ver Todos
            </Button>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {dashboardData.topProducts.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Package className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p className="font-medium">Nenhum produto vendido</p>
              <p className="text-sm">Os produtos mais vendidos aparecerão aqui</p>
              <Button 
                className="mt-4" 
                variant="outline"
                onClick={() => navigate("/products")}
              >
                <Package className="h-4 w-4 mr-2" />
                Gerenciar Produtos
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              {dashboardData.topProducts.map((product, index) => (
                <div key={index} className="flex items-center justify-between p-3 border rounded-lg">
                  <div className="flex items-center space-x-3">
                    <div className="flex-shrink-0">
                      <Package className="h-5 w-5 text-muted-foreground" />
                    </div>
                    <div>
                      <p className="font-medium">{product.name}</p>
                      <p className="text-sm text-muted-foreground">
                        {formatNumber(product.quantity)} vendidos
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-medium">R$ {formatCurrency(product.revenue)}</p>
                    <Badge variant="outline">
                      #{index + 1}º lugar
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
