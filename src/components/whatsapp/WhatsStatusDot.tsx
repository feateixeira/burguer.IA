import { cn } from "@/lib/utils";
import { useWhatsStatus, type WhatsState } from "@/lib/whatsapp";

const LOOK: Record<WhatsState, { color: string; label: string }> = {
  ready: { color: "bg-green-500", label: "WhatsApp conectado" },
  qr: { color: "bg-amber-500", label: "WhatsApp aguardando QR Code" },
  starting: { color: "bg-amber-500", label: "WhatsApp iniciando" },
  disconnected: { color: "bg-red-500", label: "WhatsApp desconectado" },
  error: { color: "bg-red-500", label: "Erro no WhatsApp" },
  offline: { color: "bg-red-500", label: "Serviço de WhatsApp fechado" },
  unauthorized: { color: "bg-red-500", label: "Chave do WhatsApp inválida" },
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
