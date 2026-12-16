import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import type { BusinessInterval, HoursOverride, WeeklyHours } from "@/utils/businessHours";

// timezone e as tabelas de horário ainda não estão nos tipos gerados do Supabase.
const db = supabase as unknown as SupabaseClient;

export interface BusinessHoursData {
  /** null = estabelecimento sem fuso configurado */
  timezone: string | null;
  weekly: WeeklyHours[];
  overrides: HoursOverride[];
}

const isoDay = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);

/** Horário semanal e exceções (de ontem em diante: um turno pode passar da meia-noite). */
export async function loadBusinessHours(establishmentId: string): Promise<BusinessHoursData> {
  const [estab, weekly, overrides] = await Promise.all([
    db.from("establishments").select("timezone").eq("id", establishmentId).maybeSingle(),
    db.from("establishment_hours").select("*").eq("estab_id", establishmentId),
    db
      .from("establishment_hours_overrides")
      .select("*")
      .eq("estab_id", establishmentId)
      .gte("date", isoDay(-2))
      .lte("date", isoDay(30)),
  ]);
  if (weekly.error) throw weekly.error;
  if (overrides.error) throw overrides.error;
  return {
    timezone: estab.data?.timezone || null,
    weekly: (weekly.data ?? []).map((w) => ({
      estab_id: w.estab_id,
      day_of_week: w.day_of_week,
      enabled: w.enabled,
      intervals: (w.intervals as BusinessInterval[]) || [],
    })),
    overrides: (overrides.data ?? []).map((o) => ({
      estab_id: o.estab_id,
      date: o.date,
      is_closed: o.is_closed,
      intervals: (o.intervals as BusinessInterval[] | null) || null,
      note: o.note || null,
    })),
  };
}
