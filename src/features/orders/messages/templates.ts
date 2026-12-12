/** Textos das mensagens de WhatsApp do pedido e as variáveis que eles aceitam. */

export type MessageKind = "saiu_entrega" | "pronto_retirada" | "atraso" | "pix" | "personalizada";

export const MESSAGE_KINDS: { kind: Exclude<MessageKind, "personalizada">; label: string; hint: string }[] = [
  { kind: "saiu_entrega", label: "Saiu para entrega", hint: "Pedidos de entrega" },
  { kind: "pronto_retirada", label: "Pronto para retirada", hint: "Pedidos de retirada" },
  { kind: "atraso", label: "Pedido atrasado", hint: "Qualquer pedido" },
  { kind: "pix", label: "Chave PIX", hint: "Quando há chave PIX cadastrada" },
];

export const KIND_LABEL: Record<MessageKind, string> = {
  saiu_entrega: "Saiu para entrega",
  pronto_retirada: "Pronto para retirada",
  atraso: "Atraso",
  pix: "Chave PIX",
  personalizada: "Mensagem",
};

export const DEFAULT_TEMPLATES: Record<Exclude<MessageKind, "personalizada">, string> = {
  saiu_entrega:
    "Olá, {nome}! 🛵 Seu pedido #{pedido} da {loja} acabou de sair para entrega. Fique atento, logo chega aí!",
  pronto_retirada: "Olá, {nome}! ✅ Seu pedido #{pedido} está pronto, já pode vir buscar. Te esperamos! — {loja}",
  atraso:
    "Olá, {nome}! Seu pedido #{pedido} está com um pequeno atraso. Já estamos finalizando e logo sai. Desculpe a espera! 🙏",
  pix: `Olá, {nome}! Aqui é da {loja} 👋

Recebemos seu pedido #{pedido} com pagamento em PIX.

💳 Nossa chave PIX é:
{pix}

Total: {total}

Por favor, envie o comprovante aqui neste chat para confirmarmos seu pedido. Obrigado!`,
};

export const TEMPLATE_VARIABLES: { key: string; label: string }[] = [
  { key: "{nome}", label: "Primeiro nome do cliente" },
  { key: "{pedido}", label: "Número do pedido" },
  { key: "{loja}", label: "Nome da loja" },
  { key: "{total}", label: "Total do pedido" },
  { key: "{pix}", label: "Chave PIX da loja" },
];

export interface MessageOrder {
  order_number: string;
  customer_name?: string | null;
  total_amount: number;
  order_type?: string | null;
  delivery_type?: string | null;
}

export interface MessageEstablishment {
  name?: string | null;
  pix_key_value?: string | null;
  pix_key?: string | null;
}

export function pixKeyOf(est: MessageEstablishment | null | undefined): string {
  return (est?.pix_key_value || est?.pix_key || "").trim();
}

/** Primeiro nome, sem sufixos que o site/PDV cola no nome ("João - ENTREGA"). */
export function firstName(name: string | null | undefined): string {
  const clean = (name || "").split(/\s[-–|(]\s?/)[0].trim();
  const first = clean.split(/\s+/)[0] || "";
  if (!first || /^cliente$/i.test(first)) return "tudo bem";
  return first.charAt(0).toUpperCase() + first.slice(1).toLowerCase();
}

export function renderTemplate(body: string, order: MessageOrder, est: MessageEstablishment | null | undefined): string {
  const total = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(order.total_amount || 0);
  const vars: Record<string, string> = {
    "{nome}": firstName(order.customer_name),
    "{pedido}": String(order.order_number ?? ""),
    "{loja}": (est?.name || "").trim() || "nossa loja",
    "{total}": total,
    "{pix}": pixKeyOf(est),
  };
  return body.replace(/\{(nome|pedido|loja|total|pix)\}/g, (m) => vars[m] ?? m).trim();
}

export function isDeliveryOrderType(order: MessageOrder): boolean {
  return order.order_type === "delivery" || order.delivery_type === "delivery";
}

/** Tipos que fazem sentido para o pedido (os outros ficam ocultos no menu). */
export function kindsForOrder(order: MessageOrder, est: MessageEstablishment | null | undefined) {
  const delivery = isDeliveryOrderType(order);
  return MESSAGE_KINDS.filter(({ kind }) => {
    if (kind === "saiu_entrega") return delivery;
    if (kind === "pronto_retirada") return !delivery;
    if (kind === "pix") return !!pixKeyOf(est);
    return true;
  });
}
