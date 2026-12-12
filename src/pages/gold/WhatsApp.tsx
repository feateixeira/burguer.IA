import { MessageCircle, ShieldAlert } from "lucide-react";
import Sidebar from "@/components/Sidebar";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { usePlanAccess } from "@/hooks/usePlanAccess";
import { useSidebarWidth } from "@/hooks/useSidebarWidth";
import { WhatsAppConnection } from "@/components/whatsapp/WhatsAppConnection";

const WhatsApp = () => {
  const sidebarWidth = useSidebarWidth();
  const planAccess = usePlanAccess();
  const hasAccess = planAccess?.hasWhatsAppAccess || false;

  return (
    <div className="flex min-h-screen bg-background">
      <Sidebar />
      <div className="flex-1 transition-all duration-300" style={{ marginLeft: `${sidebarWidth}px` }}>
        <div className="container mx-auto max-w-3xl p-4">
          <header className="mb-6">
            <div className="mb-2 flex items-center gap-2">
              <MessageCircle className="h-6 w-6 text-green-500" />
              <h1 className="text-3xl font-bold">WhatsApp</h1>
            </div>
            <p className="text-muted-foreground">
              Envie avisos aos clientes direto do sistema (saiu para entrega, atraso, chave PIX), sem abrir o WhatsApp Web.
            </p>
          </header>

          {hasAccess ? (
            <WhatsAppConnection />
          ) : (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <ShieldAlert className="h-5 w-5 text-orange-500" />
                  Disponível no Plano Premium
                </CardTitle>
                <CardDescription>Atualize seu plano para enviar mensagens de WhatsApp pelo sistema.</CardDescription>
              </CardHeader>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
};

export default WhatsApp;
