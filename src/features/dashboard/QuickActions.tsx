import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Users, Package, Zap, CreditCard, Settings, Receipt, MapPin, Percent, Truck } from "lucide-react";

interface QuickActionsProps {
  navigate: (to: string) => void;
}

/** Atalhos para as telas mais usadas. */
export function QuickActions({ navigate }: QuickActionsProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center">
          <Zap className="h-4 w-4 mr-2" />
          Central de Ações
        </CardTitle>
        <CardDescription>
          Acesse rapidamente as principais funcionalidades do sistema
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid gap-4 lg:grid-cols-2">
          <Button 
            className="h-20 flex-col space-y-2" 
            onClick={() => navigate("/pdv")}
          >
            <Receipt className="h-6 w-6" />
            <span>Abrir PDV</span>
          </Button>
          <Button 
            className="h-20 flex-col space-y-2" 
            variant="outline"
            onClick={() => navigate("/products")}
          >
            <Package className="h-6 w-6" />
            <span>Produtos</span>
          </Button>
          <Button 
            className="h-20 flex-col space-y-2" 
            variant="outline"
            onClick={() => navigate("/customers")}
          >
            <Users className="h-6 w-6" />
            <span>Clientes</span>
          </Button>
          <Button 
            className="h-20 flex-col space-y-2" 
            variant="outline"
            onClick={() => navigate("/orders")}
          >
            <CreditCard className="h-6 w-6" />
            <span>Pedidos</span>
          </Button>
        </div>
        
        <div className="mt-6 pt-6 border-t">
          <h4 className="text-sm font-medium mb-4 flex items-center">
            <Settings className="h-4 w-4 mr-2" />
            Configurações Rápidas
          </h4>
          <div className="grid gap-3 lg:grid-cols-3">
            <Button 
              size="sm" 
              variant="ghost" 
              className="justify-start"
              onClick={() => navigate("/settings")}
            >
              <MapPin className="h-4 w-4 mr-2" />
              Dados do Estabelecimento
            </Button>
            <Button 
              size="sm" 
              variant="ghost" 
              className="justify-start"
              onClick={() => navigate("/costs")}
            >
              <Percent className="h-4 w-4 mr-2" />
              Custos e Impostos
            </Button>
            <Button 
              size="sm" 
              variant="ghost" 
              className="justify-start"
              onClick={() => navigate("/settings")}
            >
              <Truck className="h-4 w-4 mr-2" />
              Delivery
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
