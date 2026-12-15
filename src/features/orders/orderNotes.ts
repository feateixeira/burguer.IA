/**
 * Leitura de `orders.notes`.
 *
 * Formato gravado pelo site (supabase/functions/online-order-intake/site-order.ts),
 * pelo PDV e pelo cardápio online:
 *
 *   Endereço: ...
 *   Complemento: ...
 *
 *   Troco para: R$ 50,00
 *
 *   Instruções do Pedido: <texto livre do cliente, sempre por último>
 */
export interface OrderNotes {
  address?: string;
  complement?: string;
  changeFor?: string;
  /** Observação geral do pedido, como o cliente escreveu. */
  instructions?: string;
}

const INSTRUCTIONS_LABEL = "Instruções do Pedido:";

/** Pedidos antigos guardavam a mensagem inteira do WhatsApp em `notes`. */
const LEGACY_MESSAGE =
  /\[\s*\d+x|\*|^\s*(Trio|Cliente|Resumo|Subtotal|Total|Pedido Na Brasa|Forma de (entrega|consumo|embalagem|pagamento))\b/im;

/** Separa o que vem antes da observação geral da observação em si. */
export function splitInstructions(notes: string | null | undefined): { header: string; instructions: string } {
  const text = (notes || "").replace(/\r\n/g, "\n").trim();
  const at = text.search(/^[ \t]*Instruções do Pedido:/im);
  if (at < 0) return { header: text, instructions: "" };
  return {
    header: text.slice(0, at).trim(),
    instructions: text.slice(at).replace(/^[ \t]*Instruções do Pedido:/i, "").trim(),
  };
}

export function joinInstructions(header: string, instructions: string): string | null {
  const general = instructions.trim();
  return [header.trim(), general && `${INSTRUCTIONS_LABEL} ${general}`].filter(Boolean).join("\n\n") || null;
}

/** Tira o endereço (pedido de entrega que virou retirada). */
export function withoutAddress(header: string): string {
  return header.replace(/^[ \t]*(Endereço|Complemento):.*\n?/gim, "").trim();
}

/** null = pedido antigo, com a mensagem inteira do WhatsApp em `notes`. */
export function parseOrderNotes(notes: string | null | undefined): OrderNotes | null {
  const { header, instructions } = splitInstructions(notes);
  if (LEGACY_MESSAGE.test(header)) return null;

  const out: OrderNotes = {};
  const free: string[] = [];
  for (const line of header.split("\n").map((l) => l.trim()).filter(Boolean)) {
    const m = line.match(/^(Endereço|Complemento|Troco para):\s*(.*)$/i);
    const label = m?.[1].toLowerCase();
    if (m && label === "endereço" && !out.address) out.address = m[2];
    else if (m && label === "complemento" && !out.complement) out.complement = m[2];
    else if (m && label === "troco para" && !out.changeFor) out.changeFor = m[2];
    else free.push(line);
  }
  if (instructions) free.push(instructions);
  if (free.length) out.instructions = free.join("\n");
  return out;
}

/** Troco que o entregador/caixa precisa separar, quando o valor é um número maior que o total. */
export function changeToReturn(changeFor: string | undefined, total: number): number | undefined {
  const m = changeFor?.match(/^R\$\s*(\d+),(\d{2})$/);
  if (!m) return undefined;
  const change = Math.round((Number(`${m[1]}.${m[2]}`) - total) * 100) / 100;
  return change > 0 ? change : undefined;
}
