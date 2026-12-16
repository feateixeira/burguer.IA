import type { SupabaseClient } from "@supabase/supabase-js";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import { loadBusinessHours } from "@/lib/businessHoursData";
import { MAX_AGE_MS, parseNoticeSettings, type ClosedNoticeSettings, type NoticeOrder, type SentNotice } from "./rules";

// order_messages ainda não está nos tipos gerados do Supabase.
const db = supabase as unknown as SupabaseClient;

async function readSettings(establishmentId: string) {
  const { data, error } = await supabase.from("establishments").select("settings").eq("id", establishmentId).single();
  if (error) throw error;
  return (data.settings ?? {}) as Record<string, Json>;
}

/** Configuração do aviso (fica em establishments.settings.closed_notice). */
export function useNoticeSettings(establishmentId: string | null) {
  return useQuery({
    queryKey: ["closed-notice", "settings", establishmentId],
    enabled: !!establishmentId,
    refetchInterval: 60_000,
    refetchIntervalInBackground: true,
    queryFn: async () => parseNoticeSettings(await readSettings(establishmentId!)),
  });
}

export function useNoticeHours(establishmentId: string | null, enabled: boolean) {
  return useQuery({
    queryKey: ["closed-notice", "hours", establishmentId],
    enabled: !!establishmentId && enabled,
    refetchInterval: 60_000,
    refetchIntervalInBackground: true,
    queryFn: () => loadBusinessHours(establishmentId!),
  });
}

export async function saveNoticeSettings(establishmentId: string, value: ClosedNoticeSettings) {
  const settings = { ...(await readSettings(establishmentId)), closed_notice: { ...value } };
  const { data, error } = await supabase.from("establishments").update({ settings }).eq("id", establishmentId).select("id");
  if (error) throw error;
  if (!data?.length) throw new Error("sem permissão para alterar esta loja");
}

export async function loadRecentOrders(establishmentId: string, from: Date): Promise<NoticeOrder[]> {
  const { data, error } = await supabase
    .from("orders")
    .select(
      "id, order_number, customer_name, customer_phone, total_amount, order_type, status, channel, origin, source_domain, created_at",
    )
    .eq("establishment_id", establishmentId)
    .gte("created_at", from.toISOString())
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) throw error;
  return (data ?? []) as unknown as NoticeOrder[];
}

/** Avisos já tentados (inclusive com falha: uma falha por demora pode ter chegado ao cliente). */
export async function loadSentNotices(establishmentId: string): Promise<SentNotice[]> {
  const { data, error } = await db
    .from("order_messages")
    .select("order_id, phone")
    .eq("establishment_id", establishmentId)
    .in("kind", ["fora_horario", "folga"])
    .gte("created_at", new Date(Date.now() - MAX_AGE_MS).toISOString())
    .limit(1000);
  if (error) throw error;
  return (data ?? []) as SentNotice[];
}
