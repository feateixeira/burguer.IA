/**
 * Normaliza telefone brasileiro para só dígitos com DDI 55.
 * Aceita "(61) 99370-9608", "061993709608", "+55 61 99370-9608".
 * Retorna null se não parecer um número válido.
 */
export function normalizeBrPhone(input) {
  let d = String(input ?? "").replace(/\D/g, "");
  if (!d) return null;
  d = d.replace(/^0+/, "");
  if (d.length === 10 || d.length === 11) d = "55" + d;
  if (!d.startsWith("55") || (d.length !== 12 && d.length !== 13)) return null;
  return d;
}
