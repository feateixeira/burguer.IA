import { Routes, Route } from "react-router-dom";
import { Wallet, FileText, Receipt, CheckCircle2, BarChart3, Calculator, Landmark } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { PageHeader } from "@/components/layout/PageHeader";
import { SubNav } from "@/components/layout/SubNav";
import { canAccess } from "@/lib/access";
import { useTeamUser } from "@/components/TeamUserProvider";
import Cash from "./finance/CashRefactored";
import Reports from "./finance/Reports";
import AccountsPayableReceivable from "./finance/AccountsPayableReceivable";
import CashReview from "./finance/CashReview";
import Dashboard from "./Dashboard";
import Costs from "./Costs";

const SUB_PAGES = [
  { name: "Dashboard", path: "/finance/dashboard", icon: BarChart3 },
  { name: "Caixa", path: "/finance/cash", icon: Wallet },
  { name: "Relatórios", path: "/finance/reports", icon: FileText },
  { name: "Contas a Pagar/Receber", path: "/finance/accounts", icon: Receipt },
  { name: "Custos", path: "/finance/costs", icon: Calculator },
  { name: "Conferência de Caixa", path: "/finance/cash-review", icon: CheckCircle2 },
];

const Finance = () => {
  const { teamUser } = useTeamUser();
  const subPages = teamUser ? SUB_PAGES.filter(({ path }) => canAccess(teamUser.role, path)) : SUB_PAGES;

  return (
    <AppShell>
      <PageHeader title="Financeiro" description="Vendas, caixa, contas e custos" icon={Landmark} />
      <SubNav items={subPages} />
      <Routes>
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/cash/*" element={<Cash />} />
        <Route path="/reports" element={<Reports />} />
        <Route path="/accounts" element={<AccountsPayableReceivable />} />
        <Route path="/costs" element={<Costs />} />
        <Route path="/cash-review" element={<CashReview />} />
        <Route path="/" element={<Dashboard />} />
      </Routes>
    </AppShell>
  );
};

export default Finance;
