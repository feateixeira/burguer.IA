/** WhatsApp comercial do burguer.IA (contratação de planos e suporte). */
export const SALES_WHATSAPP = "5561999098562";

export function openSalesWhatsApp(message: string) {
  window.open(`https://wa.me/${SALES_WHATSAPP}?text=${encodeURIComponent(message)}`, "_blank", "noopener");
}
