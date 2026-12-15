import type { TeamRole } from "@/components/TeamUserProvider";

const MANAGERS: TeamRole[] = ["master", "admin"];
const COUNTER: TeamRole[] = [...MANAGERS, "atendente"];

/** Quem pode abrir cada área. Vale a primeira regra que combinar; o que não está aqui é livre. */
const RULES: [path: string, roles: TeamRole[]][] = [
  ["/pdv", COUNTER],
  ["/credit-sales", COUNTER],
  ["/cadastros", COUNTER],
  ["/finance/cash", COUNTER],
  ["/finance", MANAGERS],
  ["/menu", MANAGERS],
  ["/gold", MANAGERS],
  ["/apps", MANAGERS],
  ["/settings", MANAGERS],
];

/** O roteador aceita maiúsculas e letras codificadas (/Settings, /%73ettings): aqui vira tudo igual. */
const normalize = (pathname: string) => {
  try {
    return decodeURIComponent(pathname).toLowerCase();
  } catch {
    return pathname.toLowerCase();
  }
};

export function canAccess(role: TeamRole, pathname: string) {
  const path = normalize(pathname);
  const rule = RULES.find(([base]) => path === base || path.startsWith(`${base}/`));
  return !rule || rule[1].includes(role);
}

/** Para onde levar quem tentou abrir uma tela que não pode. */
export function fallbackPath(role: TeamRole, pathname: string) {
  const options = normalize(pathname).startsWith("/finance") ? ["/finance/cash", "/pdv"] : ["/pdv"];
  return options.find((path) => canAccess(role, path)) ?? "/orders";
}
