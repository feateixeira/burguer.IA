/**
 * Cliente do serviço local de WhatsApp (whatsapp-service/ rodando no PC da loja).
 * Endereço e chave ficam salvos neste navegador (cada PC tem o seu serviço).
 */
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useSyncExternalStore } from "react";

export const DEFAULT_WHATSAPP_URL =
  (import.meta.env.VITE_WHATSAPP_API_URL as string | undefined) || "http://localhost:3210";

const STORAGE_KEY = "burguer.whatsapp";
const CHANGE_EVENT = "burguer-whatsapp-config";

export interface WhatsConfig {
  url: string;
  token: string;
}

export type WhatsState = "offline" | "unauthorized" | "starting" | "qr" | "ready" | "disconnected" | "error";

export interface WhatsStatus {
  state: WhatsState;
  qr: string | null;
  account: { number: string | null; name: string | null } | null;
  error: string | null;
}

export type WhatsErrorCode =
  | "offline"
  | "unauthorized"
  | "not_configured"
  | "not_ready"
  | "invalid_phone"
  | "not_on_whatsapp"
  | "empty_message"
  | "rate_limited"
  | "failed";

const MESSAGES: Record<WhatsErrorCode, string> = {
  offline: "Serviço de WhatsApp não encontrado neste computador.",
  unauthorized: "Chave do WhatsApp inválida. Confira em WhatsApp > Conexão.",
  not_configured: "WhatsApp não configurado neste computador.",
  not_ready: "WhatsApp desconectado. Escaneie o QR Code em WhatsApp > Conexão.",
  invalid_phone: "Telefone do cliente inválido.",
  not_on_whatsapp: "Esse número não tem WhatsApp.",
  empty_message: "Mensagem vazia.",
  rate_limited: "Muitas mensagens em pouco tempo. Aguarde um minuto.",
  failed: "Não foi possível enviar a mensagem.",
};

export class WhatsError extends Error {
  constructor(public code: WhatsErrorCode) {
    super(MESSAGES[code] ?? MESSAGES.failed);
  }
}

// ---------- configuração (localStorage) ----------

let cached: WhatsConfig | null | undefined;

export function getWhatsConfig(): WhatsConfig | null {
  if (cached !== undefined) return cached;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as Partial<WhatsConfig>) : null;
    cached = parsed?.token ? { url: parsed.url || DEFAULT_WHATSAPP_URL, token: parsed.token } : null;
  } catch {
    cached = null;
  }
  return cached;
}

export function saveWhatsConfig(cfg: WhatsConfig | null) {
  if (cfg) localStorage.setItem(STORAGE_KEY, JSON.stringify({ url: cfg.url.replace(/\/$/, ""), token: cfg.token.trim() }));
  else localStorage.removeItem(STORAGE_KEY);
  cached = undefined;
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

function subscribe(cb: () => void) {
  const onChange = () => {
    cached = undefined;
    cb();
  };
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) onChange();
  };
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onStorage);
  };
}

export function useWhatsConfig() {
  return useSyncExternalStore(subscribe, getWhatsConfig, () => null);
}

// ---------- chamadas ----------

async function call<T>(cfg: WhatsConfig, path: string, init?: RequestInit, timeoutMs = 20_000): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${cfg.url}${path}`, {
      ...init,
      headers: { Authorization: `Bearer ${cfg.token}`, "Content-Type": "application/json", ...init?.headers },
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch {
    throw new WhatsError("offline");
  }
  const body = await res.json().catch(() => ({}));
  if (res.ok && body?.ok) return body as T;
  const code = (body?.error as WhatsErrorCode) || "failed";
  throw new WhatsError(code in MESSAGES ? code : "failed");
}

/** Lê o status do serviço. Nunca lança erro: devolve state "offline"/"unauthorized". */
export async function fetchWhatsStatus(cfg: WhatsConfig): Promise<WhatsStatus> {
  try {
    return await call<WhatsStatus>(cfg, "/status", undefined, 5_000);
  } catch (e) {
    const state: WhatsState = e instanceof WhatsError && e.code === "unauthorized" ? "unauthorized" : "offline";
    return { state, qr: null, account: null, error: null };
  }
}

export async function sendWhatsApp(phone: string, text: string): Promise<{ id: string | null; to: string }> {
  const cfg = getWhatsConfig();
  if (!cfg) throw new WhatsError("not_configured");
  return call(cfg, "/send", { method: "POST", body: JSON.stringify({ phone, text }) }, 30_000);
}

export async function logoutWhatsApp() {
  const cfg = getWhatsConfig();
  if (!cfg) throw new WhatsError("not_configured");
  await call(cfg, "/logout", { method: "POST" });
}

// ---------- hook de status (compartilhado entre menu e página) ----------

export function useWhatsStatus() {
  const cfg = useWhatsConfig();
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: ["whatsapp-status", cfg?.url, cfg?.token],
    queryFn: () => fetchWhatsStatus(cfg!),
    enabled: !!cfg,
    refetchInterval: (q) => {
      const s = q.state.data?.state;
      return s === "qr" || s === "starting" ? 3_000 : 20_000;
    },
    refetchOnWindowFocus: true,
    retry: false,
  });
  const refresh = useCallback(() => qc.invalidateQueries({ queryKey: ["whatsapp-status"] }), [qc]);
  return {
    configured: !!cfg,
    status: query.data ?? null,
    state: (cfg ? query.data?.state : undefined) as WhatsState | undefined,
    loading: !!cfg && query.isLoading,
    refresh,
  };
}
