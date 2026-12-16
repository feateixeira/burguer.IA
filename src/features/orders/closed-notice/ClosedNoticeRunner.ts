import { useEffect, useRef } from "react";
import { useCurrentEstablishment } from "@/hooks/useCurrentEstablishment";
import { usePlanAccess } from "@/hooks/usePlanAccess";
import { fetchWhatsStatus, getWhatsConfig, useWhatsConfig } from "@/lib/whatsapp";
import { sendTemplateMessage, useInvalidateOrderMessages, useMessageTemplates } from "../messages/api";
import { loadRecentOrders, loadSentNotices, useNoticeHours, useNoticeSettings } from "./api";
import { closedInfo, nextToNotify, randomDelayMs, windowStart, type SentNotice } from "./rules";

const CHECK_MS = 10_000;

/**
 * Avisa pelo WhatsApp quem fez pedido no site com a loja fechada.
 * Só roda no computador com o WhatsApp da loja configurado, e em uma aba por vez.
 * Antes de cada aviso espera um tempo sorteado, para não disparar mensagens em sequência.
 *
 * É um componente (sem tela) para só existir depois do login: plano e loja são lidos uma vez, ao montar.
 */
export function ClosedNoticeRunner({ establishmentId }: { establishmentId: string }) {
  const { hasWhatsAppAccess } = usePlanAccess();
  const configured = !!useWhatsConfig() && hasWhatsAppAccess;
  const { data: settings } = useNoticeSettings(configured ? establishmentId : null);
  const active = configured && !!settings?.enabled;
  const { data: hours } = useNoticeHours(establishmentId, active);
  const { data: templates } = useMessageTemplates(active ? establishmentId : null);
  const { data: establishment } = useCurrentEstablishment();
  const invalidate = useInvalidateOrderMessages();

  // O laço lê sempre os dados mais novos sem reiniciar a espera
  const latest = useRef({ settings, hours, templates, establishment, invalidate });
  latest.current = { settings, hours, templates, establishment, invalidate };

  useEffect(() => {
    if (!active) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let wake = () => {};
    let dueAt: number | null = null;
    // Tentados nesta aba: nada se repete mesmo se o histórico não gravar
    const tried: SentNotice[] = [];

    const check = async () => {
      const { settings, hours, templates, establishment, invalidate } = latest.current;
      const cfg = getWhatsConfig();
      if (!cfg || !settings?.enabled || !hours || !templates || establishment?.id !== establishmentId) return;
      const now = new Date();
      const info = closedInfo(now, hours);
      const order = info && (await findNext(now, hours, settings.since));
      if (!info || !order) {
        dueAt = null;
        return;
      }
      dueAt ??= Date.now() + randomDelayMs(settings.pace);
      if (Date.now() < dueAt) return;
      // Desconectado: continua na fila e tenta de novo quando voltar
      if ((await fetchWhatsStatus(cfg)).state !== "ready" || stopped) return;

      dueAt = null;
      tried.push({ order_id: order.id, phone: order.customer_phone });
      try {
        await sendTemplateMessage({ establishmentId, order, kind: info.kind, templates, establishment, opening: info.opening });
      } finally {
        invalidate(order.id);
      }
    };

    const findNext = async (now: Date, hours: NonNullable<typeof latest.current.hours>, since: string | null) => {
      const [orders, notices] = await Promise.all([
        loadRecentOrders(establishmentId, windowStart(now, since)),
        loadSentNotices(establishmentId),
      ]);
      return nextToNotify(orders, [...notices, ...tried], hours, now, since);
    };

    const loop = async () => {
      while (!stopped) {
        await check().catch((e) => console.warn("[aviso fora do horário]", (e as Error).message));
        if (stopped) return;
        await new Promise<void>((resolve) => {
          wake = resolve;
          timer = setTimeout(resolve, CHECK_MS);
        });
      }
    };

    const abort = new AbortController();
    if (navigator.locks) {
      navigator.locks
        .request(`burguer-closed-notice-${establishmentId}`, { signal: abort.signal }, loop)
        .catch(() => undefined); // desligado enquanto aguardava a vez de outra aba
    } else {
      void loop();
    }

    return () => {
      stopped = true;
      abort.abort();
      clearTimeout(timer);
      wake();
    };
  }, [active, establishmentId]);

  return null;
}
