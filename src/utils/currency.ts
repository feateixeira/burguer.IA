// Formatar valor para exibição BRL
export const formatCurrency = (value: number | string | null | undefined): string => {
  if (value === null || value === undefined) return "R$ 0,00";
  
  const numValue = typeof value === "string" ? parseFloat(value) : value;
  if (isNaN(numValue)) return "R$ 0,00";
  
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(numValue);
};

/**
 * Converte valor digitado em número. Aceita "1.060,58", "1060,58", "1060.58" e "1.060".
 * Com vírgula, os pontos são separador de milhar; sem vírgula, ponto só é milhar em "1.060".
 */
export const parseCurrency = (value: string | number | null | undefined): number => {
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  const cleaned = String(value ?? "").replace(/[^\d,.-]/g, "");
  let normalized: string;
  if (cleaned.includes(",")) normalized = cleaned.replace(/\./g, "").replace(",", ".");
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(cleaned)) normalized = cleaned.replace(/\./g, "");
  else normalized = cleaned;
  const n = parseFloat(normalized);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
};

// Máscara de input para moeda BRL
export const currencyMask = (value: string): string => {
  // Remove tudo exceto números
  const numbers = value.replace(/\D/g, "");
  
  if (!numbers) return "";
  
  // Converte para centavos e depois formata
  const cents = parseInt(numbers, 10);
  const reais = cents / 100;
  
  return new Intl.NumberFormat("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(reais);
};

