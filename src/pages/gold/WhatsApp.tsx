import { MessageCircle, ShieldAlert } from "lucide-react";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { usePlanAccess } from "@/hooks/usePlanAccess";
import { WhatsAppConnection } from "@/components/whatsapp/WhatsAppConnection";
import { TemplatesEditor } from "@/features/orders/messages/TemplatesEditor";
import { useCurrentEstablishment } from "@/hooks/useCurrentEstablishment";
import { AppShell } from "@/components/layout/AppShell";
import { PageHeader } from "@/components/layout/PageHeader";

const WhatsApp = () => {
  const planAccess = usePlanAccess();
  const hasAccess = planAccess?.hasWhatsAppAccess || false;
  const { data: establishment } = useCurrentEstablishment();

  return (
    <AppShell className="max-w-5xl">
          <PageHeader
            title="WhatsApp"
            description="Avisos aos clientes direto do sistema (saiu para entrega, atraso, chave PIX), sem abrir o WhatsApp Web"
            icon={MessageCircle}
          />

          {hasAccess ? (
            <div className="grid gap-6">
              <WhatsAppConnection />
              {establishment && <TemplatesEditor establishment={establishment} />}
            </div>
          ) : (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <ShieldAlert className="h-5 w-5 text-primary" />
                  Disponível no Plano Premium
                </CardTitle>
                <CardDescription>Atualize seu plano para enviar mensagens de WhatsApp pelo sistema.</CardDescription>
              </CardHeader>
            </Card>
          )}
    </AppShell>
  );
};

export default WhatsApp;
