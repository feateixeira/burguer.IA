import { useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, Check, Loader2, MessageCircle, PenLine, Send, X } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Textarea } from "@/components/ui/textarea";
import { useWhatsStatus } from "@/lib/whatsapp";
import { cn } from "@/lib/utils";
import { sendOrderMessage, useInvalidateOrderMessages, useOrderMessages, type OrderMessage, type Templates } from "./api";
import {
  DEFAULT_TEMPLATES,
  KIND_LABEL,
  kindsForOrder,
  renderTemplate,
  type MessageEstablishment,
  type MessageKind,
  type MessageOrder,
} from "./templates";

interface Props {
  order: MessageOrder & { id: string; customer_phone?: string | null };
  establishmentId: string;
  establishment: MessageEstablishment | null;
  templates: Templates | undefined;
  /** Último envio bem-sucedido (para mostrar "✓ Saiu para entrega" no botão). */
  lastSent?: { count: number; last: Pick<OrderMessage, "kind" | "created_at"> };
  size?: "sm" | "default";
}

/** Botão "WhatsApp" do pedido: escolhe a mensagem, confere o texto e envia pelo WhatsApp da loja. */
export function OrderMessageButton({ order, establishmentId, establishment, templates, lastSent, size = "sm" }: Props) {
  const [kind, setKind] = useState<MessageKind | null>(null);
  const [body, setBody] = useState("");

  if (!order.customer_phone?.trim()) return null;

  const open = (k: MessageKind) => {
    setKind(k);
    setBody(k === "personalizada" ? "" : renderTemplate(templates?.[k] ?? DEFAULT_TEMPLATES[k], order, establishment));
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="outline"
            size={size}
            className="h-9 gap-2 border-green-600/40 text-green-700 hover:bg-green-50 hover:text-green-800 dark:text-green-400 dark:hover:bg-green-950/30"
            title={lastSent ? `Último aviso: ${KIND_LABEL[lastSent.last.kind]} às ${hhmm(lastSent.last.created_at)}` : "Enviar aviso pelo WhatsApp"}
          >
            <MessageCircle className="h-4 w-4" />
            WhatsApp
            {lastSent && (
              <Badge variant="secondary" className="h-5 gap-1 px-1.5 text-[11px] font-medium">
                <Check className="h-3 w-3" />
                {KIND_LABEL[lastSent.last.kind]}
              </Badge>
            )}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuLabel>Avisar o cliente</DropdownMenuLabel>
          {kindsForOrder(order, establishment).map((k) => (
            <DropdownMenuItem key={k.kind} onSelect={() => open(k.kind)}>
              {k.label}
            </DropdownMenuItem>
          ))}
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => open("personalizada")}>
            <PenLine className="mr-2 h-4 w-4" />
            Escrever mensagem…
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <SendDialog
        order={order}
        establishmentId={establishmentId}
        kind={kind}
        body={body}
        setBody={setBody}
        onClose={() => setKind(null)}
      />
    </>
  );
}

function SendDialog({
  order,
  establishmentId,
  kind,
  body,
  setBody,
  onClose,
}: {
  order: Props["order"];
  establishmentId: string;
  kind: MessageKind | null;
  body: string;
  setBody: (v: string) => void;
  onClose: () => void;
}) {
  const [sending, setSending] = useState(false);
  const { state } = useWhatsStatus();
  const history = useOrderMessages(kind ? order.id : null);
  const invalidate = useInvalidateOrderMessages();
  const notReady = state !== "ready";

  const send = async () => {
    if (!kind || !body.trim()) return;
    setSending(true);
    try {
      await sendOrderMessage({ establishmentId, order, kind, body: body.trim() });
      toast.success(`Mensagem enviada para ${order.customer_name || order.customer_phone}`);
      onClose();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSending(false);
      invalidate(order.id);
    }
  };

  return (
    <Dialog open={!!kind} onOpenChange={(v) => !v && !sending && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{kind ? KIND_LABEL[kind] : ""} · Pedido #{order.order_number}</DialogTitle>
          <DialogDescription>
            Para {order.customer_name || "cliente"} · {order.customer_phone}
          </DialogDescription>
        </DialogHeader>

        {notReady && (
          <div className="flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              O WhatsApp da loja não está conectado neste computador.{" "}
              <Link to="/gold/whatsapp" className="font-medium underline">
                Ver conexão
              </Link>
            </span>
          </div>
        )}

        <Textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          rows={kind === "pix" ? 10 : 5}
          placeholder="Escreva a mensagem…"
          autoFocus
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) send();
          }}
        />

        {!!history.data?.length && (
          <div className="space-y-1">
            <p className="text-xs font-medium text-muted-foreground">Já enviadas neste pedido</p>
            <ul className="max-h-32 space-y-1 overflow-y-auto text-xs">
              {history.data.map((m) => (
                <li key={m.id} className="flex items-center gap-2">
                  {m.status === "sent" ? (
                    <Check className="h-3.5 w-3.5 text-green-600" />
                  ) : (
                    <X className="h-3.5 w-3.5 text-red-600" />
                  )}
                  <span className="tabular-nums text-muted-foreground">{hhmm(m.created_at)}</span>
                  <span className={cn(m.status === "failed" && "text-red-600")}>
                    {KIND_LABEL[m.kind] ?? m.kind}
                    {m.status === "failed" && m.error ? ` — ${m.error}` : ""}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <DialogFooter>
          <Button variant="ghost" onClick={onClose} disabled={sending}>
            Cancelar
          </Button>
          <Button onClick={send} disabled={sending || !body.trim()} className="bg-green-600 hover:bg-green-700">
            {sending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
            Enviar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function hhmm(iso: string) {
  return new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}
