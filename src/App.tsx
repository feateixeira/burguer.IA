import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Routes, Route } from "react-router-dom";
import { OrderNotificationProvider } from "@/components/OrderNotificationProvider";
import { AdminNotificationDisplay } from "@/components/AdminNotificationDisplay";
import Auth from "./pages/Auth";
import Admin from "./pages/Admin";
import PDV from "./pages/PDV";
import Settings from "./pages/Settings";
import Orders from "./pages/Orders";
import CreditSales from "./pages/CreditSales";
import Apps from "./pages/Apps";
import PasswordPanel from "./pages/PasswordPanel";
import PasswordDisplay from "./pages/PasswordDisplay";
import Totem from "./pages/Totem";
import Menu from "./pages/Menu";
import MenuPublic from "./pages/MenuPublic";
import Finance from "./pages/Finance";
import Cadastros from "./pages/Cadastros";
import NotFound from "./pages/NotFound";
import Assistant from "./pages/gold/Assistant";
import AssistantSettings from "./pages/gold/AssistantSettings";
import WhatsApp from "./pages/gold/WhatsApp";
import { TeamUserProvider } from "@/components/TeamUserProvider";
import { ConfirmProvider } from "@/hooks/useConfirm";
import { AccessGuard } from "@/components/AccessGuard";
import { SessionGuard } from "@/components/SessionGuard";
import { useSessionCleanup } from "@/hooks/useSessionCleanup";
import { ErrorBoundary } from "@/components/ErrorBoundary";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Retry automático em caso de erro de rede
      retry: 2,
      // Refetch automático quando a janela ganha foco (recupera de problemas de conexão)
      refetchOnWindowFocus: true,
      // Timeout para queries
      staleTime: 30000,
    },
  },
});

// Componente interno para usar hooks
const AppContent = () => {
  // Limpar sessão ao fechar aba/navegador
  useSessionCleanup();

  return (
      <TooltipProvider>
        <Toaster />
        <BrowserRouter
          future={{
            v7_startTransition: true,
            v7_relativeSplatPath: true,
          }}
        >
          <OrderNotificationProvider>
            <TeamUserProvider>
              <ConfirmProvider>
              <SessionGuard>
              <AccessGuard>
              <Routes>
                <Route path="/" element={<Auth />} />
                <Route path="/auth" element={<Auth />} />
                <Route path="/admin" element={<Admin />} />
                <Route path="/pdv" element={<PDV />} />
                <Route path="/orders" element={<Orders />} />
                <Route path="/credit-sales" element={<CreditSales />} />
                <Route path="/apps" element={<Apps />} />
                <Route path="/password-panel" element={<PasswordPanel />} />
                <Route path="/password-display" element={<PasswordDisplay />} />
                <Route path="/totem" element={<Totem />} />
                <Route path="/settings" element={<Settings />} />
                <Route path="/menu" element={<Menu />} />
                <Route path="/menu-public/:slug" element={<MenuPublic />} />
                <Route path="/cardapio/:slug" element={<MenuPublic />} />
                <Route path="/finance/*" element={<Finance />} />
                <Route path="/cadastros/*" element={<Cadastros />} />
                <Route path="/gold/assistant" element={<Assistant />} />
                <Route path="/gold/assistant/settings" element={<AssistantSettings />} />
                <Route path="/gold/whatsapp" element={<WhatsApp />} />
                {/* Endereços antigos que ainda podem estar salvos nos favoritos */}
                <Route path="/landing" element={<Navigate to="/" replace />} />
                <Route path="/dashboard" element={<Navigate to="/finance/dashboard" replace />} />
                <Route path="/products" element={<Navigate to="/cadastros/products" replace />} />
                <Route path="/customers" element={<Navigate to="/cadastros/customers" replace />} />
                <Route path="/costs" element={<Navigate to="/finance/costs" replace />} />
                {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
                <Route path="*" element={<NotFound />} />
              </Routes>
              </AccessGuard>
              <AdminNotificationDisplay />
              </SessionGuard>
              </ConfirmProvider>
            </TeamUserProvider>
          </OrderNotificationProvider>
        </BrowserRouter>
      </TooltipProvider>
  );
};

const App = () => (
  <ErrorBoundary>
    <QueryClientProvider client={queryClient}>
      <AppContent />
    </QueryClientProvider>
  </ErrorBoundary>
);

export default App;
