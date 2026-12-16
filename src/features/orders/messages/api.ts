/** Envio de mensagens do pedido + histórico (order_messages) + textos (message_templates). */
import type { SupabaseClient } from "@supabase/supabase-js";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { sendWhatsApp, WhatsError } from "@/lib/whatsapp";
import { DEFAULT_TEMPLATES, renderTemplate, type MessageEstablishment, type MessageKind, type MessageOrder } from "./templates";

// As tabelas novas ainda não estão nos tipos gerados do Supabase.
const db = supabase as unknown as SupabaseClient;

export interface OrderMessage {
  id: string;
  order_id: string;
  kind: MessageKind;
  phone: string | null;
  body: string;
  status: "sent" | "failed";
  error: string | null;
  created_at: string;
}

export type Templates = Record<Exclude<MessageKind, "personalizada">, string>;

// ---------- textos ----------

export function useMessageTemplates(establishmentId: string | null | undefined) {
  return useQuery({
    queryKey: ["message-templates", establishmentId],
    enabled: !!establishmentId,
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<Templates> => {
      const { data, error } = await db
        .from("message_templates")
        .select("kind, body")
        .eq("establishment_id", establishmentId!);
      // Tabela ainda não criada → usa os textos padrão
      if (error) return { ...DEFAULT_TEMPLATES };
      const custom = Object.fromEntries((data ?? []).map((r: { kind: string; body: string }) => [r.kind, r.body]));
      return { ...DEFAULT_TEMPLATES, ...custom } as Templates;
    },
  });
}

export async function saveMessageTemplate(establishmentId: string, kind: keyof Templates, body: string) {
  const isDefault = body.trim() === DEFAULT_TEMPLATES[kind].trim();
  const q = isDefault
    ? db.from("message_templates").delete().eq("establishment_id", establishmentId).eq("kind", kind)
    : db
        .from("message_templates")
        .upsert({ establishment_id: establishmentId, kind, body, updated_at: new Date().toISOString() });
  const { error } = await q;
  if (error) throw error;
}

// ---------- histórico ----------

export function useOrderMessages(orderId: string | null | undefined) {
  return useQuery({
    queryKey: ["order-messages", orderId],
    enabled: !!orderId,
    queryFn: async (): Promise<OrderMessage[]> => {
      const { data, error } = await db
        .from("order_messages")
        .select("id, order_id, kind, phone, body, status, error, created_at")
        .eq("order_id", orderId!)
        .order("created_at", { ascending: false });
      if (error) return [];
      return (data ?? []) as OrderMessage[];
    },
  });
}

/** Resumo para a lista: último envio bem-sucedido de cada pedido. */
export function useOrderMessageSummary(orderIds: string[]) {
  const ids = [...orderIds].sort();
  return useQuery({
    queryKey: ["order-messages-summary", ids],
    enabled: ids.length > 0,
    staleTime: 15_000,
    queryFn: async (): Promise<Record<string, { count: number; last: OrderMessage }>> => {
      const { data, error } = await db
        .from("order_messages")
        .select("id, order_id, kind, status, created_at")
        .in("order_id", ids.slice(0, 300))
        .eq("status", "sent")
        .order("created_at", { ascending: false });
      if (error) return {};
      const out: Record<string, { count: number; last: OrderMessage }> = {};
      for (const m of (data ?? []) as OrderMessage[]) {
        const cur = out[m.order_id];
        if (cur) cur.count++;
        else out[m.order_id] = { count: 1, last: m };
      }
      return out;
    },
  });
}

// ---------- envio ----------

export interface SendOrderMessageInput {
  establishmentId: string;
  order: MessageOrder & { id: string; customer_phone?: string | null };
  kind: MessageKind;
  body: string;
}

/** Envia pelo WhatsApp da loja e registra no histórico (enviada ou falhou). Lança WhatsError se falhar. */
export async function sendOrderMessage({ establishmentId, order, kind, body }: SendOrderMessageInput) {
  const phone = order.customer_phone?.trim() || null;
  let error: WhatsError | null = null;
  try {
    if (!phone) throw new WhatsError("invalid_phone");
    await sendWhatsApp(phone, body);
  } catch (e) {
    error = e instanceof WhatsError ? e : new WhatsError("failed");
  }

  const { error: logError } = await db.from("order_messages").insert({
    establishment_id: establishmentId,
    order_id: order.id,
    kind,
    phone,
    body,
    status: error ? "failed" : "sent",
    error: error?.message ?? null,
  });
  if (logError) console.warn("Histórico de mensagens indisponível:", logError.message);

  if (error) throw error;
}

/** Envia um tipo padrão usando o texto salvo da loja. */
export async function sendTemplateMessage(
  input: Omit<SendOrderMessageInput, "body"> & { templates: Templates | undefined; establishment: MessageEstablishment | null; opening?: string },
) {
  if (input.kind === "personalizada") throw new Error("Use sendOrderMessage para mensagem livre.");
  const template = input.templates?.[input.kind] ?? DEFAULT_TEMPLATES[input.kind];
  return sendOrderMessage({ ...input, body: renderTemplate(template, input.order, input.establishment, input.opening) });
}

export function useInvalidateOrderMessages() {
  const qc = useQueryClient();
  return (orderId?: string) => {
    qc.invalidateQueries({ queryKey: ["order-messages-summary"] });
    if (orderId) qc.invalidateQueries({ queryKey: ["order-messages", orderId] });
  };
}
