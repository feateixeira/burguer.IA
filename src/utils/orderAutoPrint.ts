import { supabase } from "@/integrations/supabase/client";
import { printOrderReceipt } from "@/features/orders/printOrderReceipt";
import type { Order } from "@/features/orders/types";

/**
 * Impressão automática quando a página de Pedidos não está aberta.
 * Usa o mesmo cupom da impressão manual (endereço, observações e troco incluídos).
 */
export async function printOrderForAutoAccept(orderId: string): Promise<void> {
  const { data: order, error } = await supabase
    .from("orders")
    .select("*, order_items (*, products (name, categories(name)))")
    .eq("id", orderId)
    .single();
  if (error || !order) throw error || new Error("Pedido não encontrado");

  const { data: establishment } = await supabase
    .from("establishments")
    .select("name, address, phone")
    .eq("id", order.establishment_id)
    .single();

  await printOrderReceipt(order as unknown as Order, establishment);
}
