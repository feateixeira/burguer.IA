import { Routes, Route } from "react-router-dom";
import { Package, Users, Tag, Truck, FolderOpen } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { PageHeader } from "@/components/layout/PageHeader";
import { SubNav } from "@/components/layout/SubNav";
import Products from "./Products";
import Customers from "./Customers";
import Promotions from "./Promotions";
import Suppliers from "./Suppliers";

const subPages = [
  { name: "Produtos", path: "/cadastros/products", icon: Package },
  { name: "Clientes", path: "/cadastros/customers", icon: Users },
  { name: "Promoções", path: "/cadastros/promotions", icon: Tag },
  { name: "Fornecedores", path: "/cadastros/suppliers", icon: Truck },
];

const Cadastros = () => (
  <AppShell>
    <PageHeader
      title="Cadastros"
      description="Produtos, clientes, promoções e fornecedores"
      icon={FolderOpen}
    />
    <SubNav items={subPages} />
    <Routes>
      <Route path="/products/*" element={<Products />} />
      <Route path="/customers/*" element={<Customers />} />
      <Route path="/promotions/*" element={<Promotions />} />
      <Route path="/suppliers/*" element={<Suppliers />} />
      <Route path="/" element={<Products />} />
    </Routes>
  </AppShell>
);

export default Cadastros;
