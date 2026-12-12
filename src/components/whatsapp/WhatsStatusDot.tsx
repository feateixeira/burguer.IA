import { cn } from "@/lib/utils";
import { useWhatsStatus, type WhatsState } from "@/lib/whatsapp";

const LOOK: Record<WhatsState, { color: string; label: string }> = {
  ready: { color: "bg-success", label: "WhatsApp conectado" },
  qr: { color: "bg-warning", label: "WhatsApp aguardando QR Code" },
  starting: { color: "bg-warning", label: "WhatsApp iniciando" },
  disconnected: { color: "bg-destructive", label: "WhatsApp desconectado" },
  error: { color: "bg-destructive", label: "Erro no WhatsApp" },
  offline: { color: "bg-destructive", label: "Serviço de WhatsApp fechado" },
  unauthorized: { color: "bg-destructive", label: "Chave do WhatsApp inválida" },
};

/** Bolinha de status do WhatsApp. Não aparece se o PC não tiver o WhatsApp configurado. */
export function WhatsStatusDot({ className }: { className?: string }) {
  const { state } = useWhatsStatus();
  if (!state) return null;
  const look = LOOK[state];
  return (
    <span
      role="status"
      aria-label={look.label}
      title={look.label}
      className={cn("inline-block h-2.5 w-2.5 rounded-full ring-2 ring-background", look.color, className)}
    />
  );
}
