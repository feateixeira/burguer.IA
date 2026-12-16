/** Regras do aviso automático de pedido recebido com a loja fechada (sem acesso a banco ou tela). */
import {
  describeOpening,
  getTodayStatus,
  intervalsForDate,
  localDate,
  type HoursOverride,
  type WeeklyHours,
} from "@/utils/businessHours";
import { isOnlineSiteOrder } from "@/utils/orderSiteOrder";
import type { ClosedNoticeKind } from "../messages/templates";

export type Pace = "rapido" | "normal" | "lento";

/** Espera sorteada antes de cada aviso, em segundos. */
export const PACES: Record<Pace, { label: string; min: number; max: number }> = {
  rapido: { label: "30 segundos a 2 minutos", min: 30, max: 120 },
  normal: { label: "1 a 4 minutos (recomendado)", min: 60, max: 240 },
  lento: { label: "3 a 8 minutos", min: 180, max: 480 },
};

export interface ClosedNoticeSettings {
  enabled: boolean;
  /** Quando foi ligado: pedidos anteriores não recebem aviso. */
  since: string | null;
  pace: Pace;
}

export function parseNoticeSettings(settings: unknown): ClosedNoticeSettings {
  const raw = ((settings as Record<string, unknown> | null)?.closed_notice ?? {}) as Partial<ClosedNoticeSettings>;
  return {
    enabled: raw.enabled === true,
    since: raw.since ?? null,
    pace: raw.pace && raw.pace in PACES ? raw.pace : "normal",
  };
}

export interface Hours {
  timezone: string | null;
  weekly: WeeklyHours[];
  overrides: HoursOverride[];
}

export interface ClosedInfo {
  kind: ClosedNoticeKind;
  /** "amanhã às 18:00" */
  opening: string;
}

/** Como avisar neste instante, ou null se a loja está aberta ou sem horário cadastrado. */
export function closedInfo(now: Date, { timezone, weekly, overrides }: Hours): ClosedInfo | null {
  // Sem horário salvo não dá para saber se está fechado: melhor não avisar ninguém
  if (!weekly.length) return null;
  const tz = timezone || "America/Sao_Paulo";
  const status = getTodayStatus(now, tz, weekly, overrides);
  if (status.isOpen) return null;
  const worksToday = intervalsForDate(localDate(now, tz), weekly, overrides).length > 0;
  return {
    kind: worksToday ? "fora_horario" : "folga",
    opening: status.nextOpenAt ? describeOpening(status.nextOpenAt, now, tz) : "em breve",
  };
}

export const MAX_AGE_MS = 12 * 60 * 60_000;
const DONE_STATUSES = ["cancelled", "canceled", "completed", "delivered"];

export interface NoticeOrder {
  id: string;
  order_number: string;
  customer_name: string | null;
  customer_phone: string | null;
  total_amount: number;
  order_type: string | null;
  status: string;
  channel: string | null;
  origin: string | null;
  source_domain: string | null;
  created_at: string;
}

export interface SentNotice {
  order_id: string;
  phone: string | null;
}

export function phoneKey(phone: string | null | undefined): string {
  const digits = (phone || "").replace(/\D/g, "");
  return digits.length > 11 && digits.startsWith("55") ? digits.slice(2) : digits;
}

/** Início da janela de pedidos que ainda podem ser avisados. */
export function windowStart(now: Date, since: string | null): Date {
  return new Date(Math.max(now.getTime() - MAX_AGE_MS, since ? Date.parse(since) : 0));
}

/**
 * Próximo pedido a avisar: do site, recebido com a loja fechada, ainda em aberto e nunca avisado.
 * Cada telefone recebe no máximo um aviso por janela, mesmo com vários pedidos.
 */
export function nextToNotify(
  orders: NoticeOrder[],
  notices: SentNotice[],
  hours: Hours,
  now: Date,
  since: string | null,
): NoticeOrder | null {
  const start = windowStart(now, since).getTime();
  const orderIds = new Set(notices.map((n) => n.order_id));
  const phones = new Set(notices.map((n) => phoneKey(n.phone)));
  const pending = orders.filter((o) => {
    const created = Date.parse(o.created_at);
    const phone = phoneKey(o.customer_phone);
    return (
      created >= start &&
      isOnlineSiteOrder(o) &&
      !DONE_STATUSES.includes(o.status) &&
      phone.length >= 10 &&
      !orderIds.has(o.id) &&
      !phones.has(phone) &&
      closedInfo(new Date(created), hours) !== null
    );
  });
  return pending.sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at))[0] ?? null;
}

export function randomDelayMs(pace: Pace, random = Math.random): number {
  const { min, max } = PACES[pace];
  return Math.round((min + random() * (max - min)) * 1000);
}
