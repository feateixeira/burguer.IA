import { Clock, CreditCard, MapPin, Package, Phone } from "lucide-react";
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

/** Colunas de informação do card do pedido: cliente, status/pagamento e total. */
export function OrderSummary({ order, fromNaBrasaSite, isFromOnlineMenu, isFromTotem }: Props) {
  return (
    <div className="flex-1 grid grid-cols-1 lg:grid-cols-3 gap-4">
      <div>
        <h3 className="font-semibold text-lg mb-2 flex items-center gap-2">
          Pedido #{order.order_number}
          {fromNaBrasaSite && (
            <Badge variant="outline" className="text-xs bg-info/10">
              SITE
            </Badge>
          )}
          {isFromOnlineMenu && (
            <Badge variant="outline" className="text-xs bg-purple-50 dark:bg-purple-950/20">
              ONLINE
            </Badge>
          )}
          {isFromTotem && (
            <Badge variant="outline" className="text-xs bg-primary/10">
              TOTEM
            </Badge>
          )}
          {order.is_credit_sale && (
            <Badge variant="outline" className="text-xs bg-warning/10 border-warning text-warning">
              <CreditCard className="h-3 w-3 mr-1" />
              FIADO
            </Badge>
          )}
          {isPaymentMethodToConfirm(order.payment_method) ? (
            <Badge className="text-xs bg-[#f97316] hover:bg-[#f97316] text-white border-none font-bold">
              ⚠️ À CONFIRMAR
            </Badge>
          ) : (
            <Badge variant="outline" className="text-xs text-muted-foreground">
              {getPaymentMethodLabel(order.payment_method)}
            </Badge>
          )}
        </h3>
        <div className="space-y-1 text-sm text-muted-foreground">
          {order.customer_name && (
            <p className="flex items-center">
              <Package className="h-4 w-4 mr-1" />
              {order.customer_name}
            </p>
          )}
          {order.customer_phone && (
            <p className="flex items-center">
              <Phone className="h-4 w-4 mr-1" />
              {order.customer_phone}
            </p>
          )}
          {order.table_number && (
            <p className="flex items-center">
              <MapPin className="h-4 w-4 mr-1" />
              Mesa {order.table_number}
            </p>
          )}
        </div>
      </div>

      <div>
        <div className="space-y-2">
          <Badge className={getStatusColor(order.status)}>
            {getStatusText(order.status)}
          </Badge>
          {order.queued_until_next_open && (
            <Badge 
              variant="outline"
              className="border-purple-500 text-purple-700 bg-purple-50 dark:bg-purple-950/20"
              title={order.release_at ? `Será liberado em: ${new Date(order.release_at).toLocaleString("pt-BR")}` : "Pré-pedido aguardando abertura"}
            >
              Pré-pedido
              {order.release_at && (
                <span className="ml-2 text-xs">
                  ({new Date(order.release_at).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })})
                </span>
              )}
            </Badge>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <Badge 
              variant="outline"
              className={order.payment_status === "paid" 
                ? "border-success text-success bg-success/10" 
                : "border-primary text-primary bg-primary/10"
              }
            >
              {order.payment_status === "paid" ? "Pago" : "Pendente"}
            </Badge>
            {isPaymentMethodToConfirm(order.payment_method) && (
              <Badge className="bg-[#f97316] hover:bg-[#f97316] text-white border-none text-[11px] font-bold tracking-wide px-2.5 py-0.5">
                ⚠️ Pagamento a confirmar
              </Badge>
            )}
          </div>
          {order.rejection_reason && (
            <div className="mt-2 p-2 bg-destructive/10 border border-destructive/30 rounded text-xs">
              <strong className="text-destructive block mb-1">Motivo da Recusa:</strong>
              <p className="text-destructive">{order.rejection_reason}</p>
            </div>
          )}
          <p className="text-sm text-muted-foreground flex items-center">
            <Clock className="h-4 w-4 mr-1" />
            {new Date(order.created_at).toLocaleString("pt-BR")}
          </p>
        </div>
      </div>

      <div className="text-right">
        <p className="text-2xl font-bold text-primary flex items-center justify-end">
          {formatCurrencyBR(order.total_amount)}
        </p>
        <p className="text-sm text-muted-foreground">
          {order.order_items?.length || 0} item(s)
        </p>
      </div>
    </div>
  );
}
