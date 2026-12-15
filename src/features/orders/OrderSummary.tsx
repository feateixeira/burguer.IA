import { AlertTriangle, MapPin, Phone } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { getPaymentMethodLabel, isPaymentMethodToConfirm } from "@/utils/paymentMethod";
import { formatCurrencyBR } from "./receiptText";
import { getStatusColor, getStatusText } from "./orderStatus";
import type { Order } from "./types";

interface Props {
  order: Order;
  fromNaBrasaSite: boolean;
  isFromOnlineMenu: boolean;
  isFromTotem: boolean;
}

function orderTime(iso: string) {
  const date = new Date(iso);
  const time = date.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  return date.toDateString() === new Date().toDateString()
    ? `Hoje, ${time}`
    : `${date.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "2-digit" })}, ${time}`;
}

/** Informações do card do pedido: número, origem, cliente, pagamento, total e observações. */
export function OrderSummary({ order, fromNaBrasaSite, isFromOnlineMenu, isFromTotem }: Props) {
  const source = fromNaBrasaSite ? "Site" : isFromOnlineMenu ? "Cardápio online" : isFromTotem ? "Totem" : "PDV";
  const itemCount = order.order_items?.length || 0;
  const paymentToConfirm = isPaymentMethodToConfirm(order.payment_method);
  const paid = order.payment_status === "paid";

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-xl font-semibold tracking-tight">#{order.order_number}</h3>
            <Badge variant="outline" className={getStatusColor(order.status)}>
              {getStatusText(order.status)}
            </Badge>
            {order.is_credit_sale && (
              <Badge variant="outline" className="border-transparent bg-highlight/35">
                Fiado
              </Badge>
            )}
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            {source} · {orderTime(order.created_at)}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className="font-display text-2xl font-semibold tracking-tight">{formatCurrencyBR(order.total_amount)}</p>
          {itemCount > 0 && (
            <p className="text-sm text-muted-foreground">
              {itemCount} {itemCount === 1 ? "item" : "itens"}
            </p>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-sm">
        {order.customer_name && <span className="font-medium">{order.customer_name}</span>}
        {order.customer_phone && (
          <span className="flex items-center gap-1.5 text-muted-foreground">
            <Phone className="h-4 w-4" />
            {order.customer_phone}
          </span>
        )}
        {order.table_number && (
          <span className="flex items-center gap-1.5 text-muted-foreground">
            <MapPin className="h-4 w-4" />
            Mesa {order.table_number}
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {paymentToConfirm ? (
          <Badge className="gap-1 border-transparent bg-highlight text-highlight-foreground hover:bg-highlight">
            <AlertTriangle className="h-3 w-3" />
            Forma de pagamento a confirmar
          </Badge>
        ) : (
          <Badge variant="outline">{getPaymentMethodLabel(order.payment_method)}</Badge>
        )}
        <Badge
          variant="outline"
          className={paid ? "border-transparent bg-success/10 text-success" : "border-transparent bg-warning/10 text-warning"}
        >
          {paid ? "Pago" : "Pagamento pendente"}
        </Badge>
        {order.queued_until_next_open && (
          <Badge variant="outline" className="border-transparent bg-info/10 text-info">
            Pré-pedido
            {order.release_at &&
              ` para ${new Date(order.release_at).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}`}
          </Badge>
        )}
      </div>

      {order.rejection_reason && (
        <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
          <strong className="font-semibold">Motivo da recusa:</strong> {order.rejection_reason}
        </p>
      )}

      {order.notes && (
        <p className="max-h-48 overflow-y-auto whitespace-pre-line break-words rounded-lg bg-secondary/70 px-3 py-2 text-sm leading-relaxed">
          {order.notes}
        </p>
      )}
    </div>
  );
}
