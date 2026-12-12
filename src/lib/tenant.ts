/**
 * Regras por cliente/conta, num lugar só.
 * Antes cada página repetia o e-mail do admin e a checagem do nome "Na Brasa".
 */

/** Admin da plataforma (dono do SaaS). Pode ser trocado por VITE_SYSTEM_ADMIN_EMAIL. */
export const SYSTEM_ADMIN_EMAIL = (
  (import.meta.env.VITE_SYSTEM_ADMIN_EMAIL as string | undefined) || "fellipe_1693@outlook.com"
).toLowerCase();

export function isSystemAdmin(email: string | null | undefined): boolean {
  return !!email && email.trim().toLowerCase() === SYSTEM_ADMIN_EMAIL;
}

/** Estabelecimento da rede Na Brasa (pelo nome). */
export function isNaBrasaName(name: string | null | undefined): boolean {
  const n = (name || "").toLowerCase().trim();
  return n.includes("na brasa") || n.includes("nabrasa");
}

/** Pedido que veio do site hamburguerianabrasa.com.br. */
export function isFromNaBrasaSite(order: { source_domain?: string | null } | null | undefined): boolean {
  return !!order?.source_domain?.toLowerCase().includes("hamburguerianabrasa");
}
