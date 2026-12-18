import { supabase } from "@/integrations/supabase/client";
import { CashSessionTotals } from "@/hooks/useCashSession";
import {
  getPaymentMethodSiteConfirmLabel,
  isPaymentMethodToConfirm,
  normalizePaymentMethodKey,
  PAYMENT_METHOD_A_CONFIRMAR,
} from "@/utils/paymentMethod";
import { isCancelledOrder, isDeliveryOrder } from "@/utils/deliveryOrder";

export interface CashReportOrderLine {
  orderNumber: string;
  time: string;
  amount: number;
  sortAt: number;
}

export interface CashReportPaymentGroup {
  methodKey: string;
  label: string;
  total: number;
  lines: CashReportOrderLine[];
}

export interface CashReportDeliveryBoyGroup {
  id: string;
  name: string;
  deliveriesCount: number;
  ordersTotal: number;
  dailyRate: number;
  deliveryFeesTotal: number;
  motoboyTotal: number;
  lines: CashReportOrderLine[];
}

export interface CashReportUnassignedDelivery {
  orderNumber: string;
  time: string;
  sortAt: number;
}

export interface CashClosingReportData {
  establishmentName: string;
  sessionOpenedAt: string;
  sessionClosedAt: string | null;
  openingAmount: number;
  totals: CashSessionTotals | null;
  paymentGroups: CashReportPaymentGroup[];
  deliveryBoyGroups: CashReportDeliveryBoyGroup[];
  /** Todas as entregas do período (com ou sem motoboy). */
  totalDeliveriesCount: number;
  unassignedDeliveries: CashReportUnassignedDelivery[];
  pedidosAConfirmar: number;
  ordersInCashCount: number;
}

interface SessionOrderRow {
  id: string;
  cash_session_id?: string | null;
  order_number: string | number;
  total_amount: number;
  payment_method: string | null;
  payment_method_2?: string | null;
  payment_amount_1?: number | null;
  payment_amount_2?: number | null;
  status: string;
  payment_status: string;
  created_at: string;
  updated_at?: string | null;
  credit_received_at?: string | null;
  is_credit_sale?: boolean | null;
  credit_total_with_interest?: number | null;
  source_domain?: string | null;
  channel?: string | null;
  origin?: string | null;
  accepted_and_printed_at?: string | null;
  delivery_boy_id?: string | null;
  order_type?: string | null;
  delivery_type?: string | null;
  delivery_fee?: number | null;
}

const PAYMENT_METHOD_ORDER = [
  "dinheiro",
  "cash",
  "pix",
  "cartao",
  "online",
  "whatsapp",
  "balcao",
  PAYMENT_METHOD_A_CONFIRMAR,
] as const;

function methodSortIndex(key: string): number {
  const idx = PAYMENT_METHOD_ORDER.indexOf(key as (typeof PAYMENT_METHOD_ORDER)[number]);
  return idx === -1 ? 999 : idx;
}

function formatOrderNumber(n: string | number): string {
  const s = String(n ?? "").trim();
  if (!s) return "#—";
  return s.startsWith("#") ? s : `#${s}`;
}

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function isNaBrasaEstablishment(name: string): boolean {
  return name.toLowerCase().trim() === "na brasa";
}

/** Mesmos critérios de compute_cash_session_totals (versão cliente). */
export function matchesCashSessionForReport(
  order: SessionOrderRow,
  sessionOpenedAt: string,
  sessionClosedAt: string | null,
  isNaBrasa: boolean
): boolean {
  if (order.status === "cancelled") return false;
  if (!["completed", "ready"].includes(order.status)) return false;
  if (order.payment_status !== "paid") return false;

  const opened = new Date(sessionOpenedAt).getTime();
  const closed = sessionClosedAt
    ? new Date(sessionClosedAt).getTime()
    : Date.now();

  const inWindow = (iso: string) => {
    const t = new Date(iso).getTime();
    return t >= opened && t < closed;
  };

  if (order.is_credit_sale && order.credit_received_at) {
    if (!inWindow(order.credit_received_at)) return false;
  } else {
    const createdOk = inWindow(order.created_at);
    const updatedOk = inWindow(order.updated_at || order.created_at);
    if (!createdOk && !updatedOk) return false;
  }

  if (isNaBrasa) {
    const domain = (order.source_domain || "").toLowerCase();
    const isNaBrasaSite = domain.includes("hamburguerianabrasa");
    const isOnlineSite =
      order.channel === "online" || order.origin === "site";

    if (isNaBrasaSite) {
      return !!order.accepted_and_printed_at;
    }
    if (isOnlineSite && order.source_domain) {
      return false;
    }
  }

  return true;
}

function orderAmount(order: SessionOrderRow): number {
  if (order.is_credit_sale && order.credit_received_at) {
    return Number(order.credit_total_with_interest) || Number(order.total_amount) || 0;
  }
  return Number(order.total_amount) || 0;
}

function orderReferenceTime(order: SessionOrderRow): string {
  if (order.is_credit_sale && order.credit_received_at) {
    return order.credit_received_at;
  }
  return order.updated_at || order.created_at;
}

function expandOrderPaymentLines(order: SessionOrderRow): Array<{
  methodKey: string;
  amount: number;
  sortAt: number;
  time: string;
  orderNumber: string;
}> {
  const orderNumber = formatOrderNumber(order.order_number);
  const sortAt = new Date(orderReferenceTime(order)).getTime();
  const time = formatTime(orderReferenceTime(order));

  const hasSplit =
    order.payment_method_2 &&
    order.payment_amount_1 != null &&
    order.payment_amount_2 != null;

  if (hasSplit) {
    // Igual ao banco: a 2ª forma fica com o valor informado e a 1ª com o restante do total
    const total = orderAmount(order);
    const second = Math.min(Math.max(Number(order.payment_amount_2) || 0, 0), Number(order.total_amount) || 0);
    return [
      {
        methodKey: normalizePaymentMethodKey(order.payment_method),
        amount: Math.round((total - second) * 100) / 100,
        sortAt,
        time,
        orderNumber,
      },
      {
        methodKey: normalizePaymentMethodKey(order.payment_method_2),
        amount: second,
        sortAt: sortAt + 1,
        time,
        orderNumber: `${orderNumber} (2)`,
      },
    ];
  }

  return [
    {
      methodKey: normalizePaymentMethodKey(order.payment_method),
      amount: orderAmount(order),
      sortAt,
      time,
      orderNumber,
    },
  ];
}

export async function fetchCashClosingReportData(params: {
  establishmentId: string;
  establishmentName: string;
  sessionId: string;
  sessionOpenedAt: string;
  sessionClosedAt: string | null;
  openingAmount: number;
  totals: CashSessionTotals | null;
}): Promise<CashClosingReportData> {
  const {
    establishmentId,
    establishmentName,
    sessionOpenedAt,
    sessionClosedAt,
    openingAmount,
    totals,
  } = params;

  const isNaBrasa = isNaBrasaEstablishment(establishmentName);
  const { sessionId } = params;
  const openedIso = new Date(sessionOpenedAt).toISOString();

  const ORDER_COLUMNS = `id, order_number, total_amount, payment_method, payment_method_2, payment_amount_1, payment_amount_2, status, payment_status, created_at, updated_at, credit_received_at, is_credit_sale, credit_total_with_interest, source_domain, channel, origin, accepted_and_printed_at, delivery_boy_id, order_type, delivery_type, delivery_fee`;
  const sessionWindow = `created_at.gte.${openedIso},updated_at.gte.${openedIso},credit_received_at.gte.${openedIso}`;
  const query = (linkedColumn: boolean) =>
    (supabase as any)
      .from("orders")
      .select(linkedColumn ? `cash_session_id, ${ORDER_COLUMNS}` : ORDER_COLUMNS)
      .eq("establishment_id", establishmentId)
      .neq("status", "cancelled")
      .or(linkedColumn ? `cash_session_id.eq.${sessionId},${sessionWindow}` : sessionWindow)
      .order("created_at", { ascending: true });

  // Sem a coluna cash_session_id (SQL do fechamento ainda não rodado), usa só a janela de horário
  let { data: orders, error } = await query(true);
  if (error) ({ data: orders, error } = await query(false));
  if (error) throw error;

  const rows = (orders || []) as SessionOrderRow[];

  // Pedidos ligados ao caixa (cash_session_id): cada pedido conta em um caixa só.
  // Os de antes da coluna existir caem na regra antiga, pela janela de horário.
  const linked = rows.some((o) => o.cash_session_id !== undefined);
  const cashOrders = rows.filter((o) =>
    linked
      ? o.cash_session_id === sessionId &&
        matchesCashSessionForReport(o, "1970-01-01T00:00:00Z", null, isNaBrasa)
      : matchesCashSessionForReport(o, sessionOpenedAt, sessionClosedAt, isNaBrasa)
  );

  const groupMap = new Map<string, CashReportPaymentGroup>();

  for (const order of cashOrders) {
    for (const line of expandOrderPaymentLines(order)) {
      if (!groupMap.has(line.methodKey)) {
        groupMap.set(line.methodKey, {
          methodKey: line.methodKey,
          label: getPaymentMethodSiteConfirmLabel(line.methodKey),
          total: 0,
          lines: [],
        });
      }
      const group = groupMap.get(line.methodKey)!;
      group.total += line.amount;
      group.lines.push({
        orderNumber: line.orderNumber,
        time: line.time,
        amount: line.amount,
        sortAt: line.sortAt,
      });
    }
  }

  const paymentGroups = Array.from(groupMap.values())
    .map((g) => ({
      ...g,
      lines: g.lines.sort((a, b) => a.sortAt - b.sortAt),
    }))
    .sort(
      (a, b) =>
        methodSortIndex(a.methodKey) - methodSortIndex(b.methodKey) ||
        a.label.localeCompare(b.label, "pt-BR")
    );

  const pedidosAConfirmarSession = rows.filter((o) => {
    const opened = new Date(sessionOpenedAt).getTime();
    const closed = sessionClosedAt
      ? new Date(sessionClosedAt).getTime()
      : Date.now();
    const t = new Date(o.updated_at || o.created_at).getTime();
    const inSession = t >= opened && t < closed;
    return inSession && isPaymentMethodToConfirm(o.payment_method);
  }).length;

  const sessionOpened = new Date(sessionOpenedAt).getTime();
  const sessionEnd = sessionClosedAt
    ? new Date(sessionClosedAt).getTime()
    : Date.now();

  const allDeliveryOrders = rows.filter((o) => {
    if (isCancelledOrder(o.status)) return false;
    if (!isDeliveryOrder(o)) return false;
    const t = new Date(o.created_at).getTime();
    return t >= sessionOpened && t < sessionEnd;
  });

  const unassignedDeliveries: CashReportUnassignedDelivery[] = allDeliveryOrders
    .filter((o) => !o.delivery_boy_id)
    .map((o) => ({
      orderNumber: formatOrderNumber(o.order_number),
      time: formatTime(o.created_at),
      sortAt: new Date(o.created_at).getTime(),
    }))
    .sort((a, b) => a.sortAt - b.sortAt);

  const assignedDeliveryOrders = allDeliveryOrders.filter((o) => o.delivery_boy_id);

  const boyIds = [
    ...new Set(assignedDeliveryOrders.map((o) => o.delivery_boy_id).filter(Boolean)),
  ] as string[];

  let deliveryBoyGroups: CashReportDeliveryBoyGroup[] = [];

  if (boyIds.length > 0) {
    const { data: boys } = await (supabase as any)
      .from("delivery_boys")
      .select("id, name, daily_rate, delivery_fee")
      .in("id", boyIds);

    deliveryBoyGroups = (boys || [])
      .map((boy: { id: string; name: string; daily_rate: number; delivery_fee: number }) => {
        const deliveries = assignedDeliveryOrders.filter((o) => o.delivery_boy_id === boy.id);
        const lines: CashReportOrderLine[] = deliveries
          .map((o) => ({
            orderNumber: formatOrderNumber(o.order_number),
            time: formatTime(o.created_at),
            amount: orderAmount(o),
            sortAt: new Date(o.created_at).getTime(),
          }))
          .sort((a, b) => a.sortAt - b.sortAt);

        const deliveriesCount = deliveries.length;
        const ordersTotal = lines.reduce((s, l) => s + l.amount, 0);
        const dailyRate = deliveriesCount > 0 ? Number(boy.daily_rate) || 0 : 0;
        const deliveryFee = Number(boy.delivery_fee) || 0;
        const deliveryFeesTotal = deliveriesCount * deliveryFee;

        return {
          id: boy.id,
          name: boy.name,
          deliveriesCount,
          ordersTotal,
          dailyRate,
          deliveryFeesTotal,
          motoboyTotal: dailyRate + deliveryFeesTotal,
          lines,
        };
      })
      .sort((a, b) => b.deliveriesCount - a.deliveriesCount);
  }

  return {
    establishmentName,
    sessionOpenedAt,
    sessionClosedAt,
    openingAmount,
    totals,
    paymentGroups,
    deliveryBoyGroups,
    totalDeliveriesCount: allDeliveryOrders.length,
    unassignedDeliveries,
    pedidosAConfirmar: pedidosAConfirmarSession,
    ordersInCashCount: cashOrders.length,
  };
}
