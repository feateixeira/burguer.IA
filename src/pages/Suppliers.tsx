import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SuppliersList } from "@/components/suppliers/SuppliersList";
import { SuppliersDashboard } from "@/components/suppliers/SuppliersDashboard";
import { SupplierOrders } from "@/components/suppliers/SupplierOrders";
import { Package, BarChart3, ShoppingCart } from "lucide-react";
import { SectionHeader } from "@/components/layout/PageHeader";

export default function Suppliers() {
  const [activeTab, setActiveTab] = useState("dashboard");

  return (
    <div className="w-full space-y-6">
        <SectionHeader title="Fornecedores" description="Fornecedores, pedidos de compra e pagamentos" className="mb-0" />

        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="dashboard" className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4" />
              Dashboard
            </TabsTrigger>
            <TabsTrigger value="suppliers" className="flex items-center gap-2">
              <Package className="h-4 w-4" />
              Fornecedores
            </TabsTrigger>
            <TabsTrigger value="orders" className="flex items-center gap-2">
              <ShoppingCart className="h-4 w-4" />
              Pedidos
            </TabsTrigger>
          </TabsList>

          <TabsContent value="dashboard" className="mt-6">
            <SuppliersDashboard />
          </TabsContent>

          <TabsContent value="suppliers" className="mt-6">
            <SuppliersList />
          </TabsContent>

          <TabsContent value="orders" className="mt-6">
            <SupplierOrders />
          </TabsContent>
        </Tabs>
    </div>
  );
}
