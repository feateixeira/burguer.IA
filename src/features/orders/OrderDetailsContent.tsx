import { Printer } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { getPaymentMethodLabel } from "@/utils/paymentMethod";
import { resolveOrderItemDisplayName } from "@/utils/orderItemDisplay";
import { formatCurrencyBR } from "./receiptText";
import { getStatusText } from "./orderStatus";
import type { Order } from "./types";

/** Conteúdo do diálogo "Ver detalhes" do pedido. */
export function OrderDetailsContent({ order, onPrintNonFiscal }: { order: Order; onPrintNonFiscal: (order: Order) => void }) {
  return (
    <DialogContent className="max-w-2xl">
      <DialogHeader>
        <DialogTitle>Detalhes do Pedido #{order.order_number}</DialogTitle>
      </DialogHeader>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <strong>Cliente:</strong> {order.customer_name || "N/A"}
          </div>
          <div>
            <strong>Telefone:</strong> {order.customer_phone || "N/A"}
          </div>
          <div>
            <strong>Status:</strong> {getStatusText(order.status)}
          </div>
          <div>
            <strong>Pagamento:</strong>{" "}
            <Badge 
              variant="outline"
              className={order.payment_status === "paid" 
                ? "border-green-500 text-green-700 bg-green-50 dark:bg-green-950/20 ml-2" 
                : "border-orange-500 text-orange-700 bg-orange-50 dark:bg-orange-950/20 ml-2"
              }
            >
              {order.payment_status === "paid" ? "Pago" : "Pendente"}
            </Badge>
          </div>
          <div>
            <strong>Método:</strong>{" "}
            <Badge variant="outline" className="ml-2">
              {getPaymentMethodLabel(order.payment_method)}
            </Badge>
          </div>
          {order.source_domain && (
            <div className="col-span-2">
              <strong>Origem:</strong> {order.source_domain}
            </div>
          )}
        </div>
        
        <div>
          <strong>Itens:</strong>
          <div className="mt-2 space-y-2">
            {order.order_items?.map((item, index) => {
              // Extrair adicionais do campo customizations
              let addonsInfo = null;
              try {
                const customizations = item.customizations as any;
                if (customizations && customizations.addons && Array.isArray(customizations.addons) && customizations.addons.length > 0) {
                  const addons = customizations.addons;
                  addonsInfo = addons.map((a: any) => {
                    const qty = a.quantity || 1;
                    const price = a.price || 0;
                    return `${qty}x ${a.name} (R$ ${(price * qty).toFixed(2)})`;
                  }).join(', ');
                }
              } catch (e) {
                // Erro ao processar customizations - continuar silenciosamente
              }
              
              return (
                <div key={index} className="p-2 border rounded">
                  <div className="flex justify-between items-center">
                    <span className="font-medium">{item.quantity}x {resolveOrderItemDisplayName(item)}</span>
                    <span className="font-semibold">{formatCurrencyBR(item.total_price)}</span>
                  </div>
                  {addonsInfo && (
                    <div className="mt-1.5 text-sm text-muted-foreground pl-2 border-l-2 border-primary/30">
                      <span className="font-medium">Adicionais: </span>
                      <span>{addonsInfo}</span>
                    </div>
                  )}
                  {item.notes && (
                    <div className="mt-1.5 text-sm text-muted-foreground pl-2 border-l-2 border-border">
                      <span className="font-medium">Obs: </span>
                      <span>{item.notes}</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {order.notes && (
          <div>
            <strong>Observações:</strong>
            <p className="text-sm text-muted-foreground mt-1">{order.notes}</p>
          </div>
        )}

        {order.rejection_reason && (
          <div className="p-3 bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800 rounded-lg">
            <strong className="text-red-900 dark:text-red-100">Motivo da Recusa:</strong>
            <p className="text-sm text-red-800 dark:text-red-200 mt-1">{order.rejection_reason}</p>
          </div>
        )}

        {/* Botões de Ação */}
        <div className="pt-4 border-t space-y-3">
          {/* Botão Imprimir Cupom Não Fiscal */}
          <Button
            variant="outline"
            className="w-full"
            onClick={() => onPrintNonFiscal(order)}
          >
            <Printer className="h-4 w-4 mr-2" />
            Imprimir Cupom Não Fiscal
          </Button>

        </div>
      </div>
    </DialogContent>
  );
}
