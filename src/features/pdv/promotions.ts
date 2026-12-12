/** Promoção ativa agora (datas e janela de horário opcionais). */
export function isPromotionActiveNow(promotion: any): boolean {
  if (!promotion?.active) return false;
  const now = new Date();
  const todayStr = now.toISOString().slice(0, 10);
  const startOk = todayStr >= promotion.start_date;
  const endOk = todayStr <= promotion.end_date;
  if (!(startOk && endOk)) return false;

  // Time window optional
  if (promotion.start_time) {
    const [sh, sm] = promotion.start_time.split(":").map((v: string) => parseInt(v, 10) || 0);
    const startMinutes = sh * 60 + sm;
    const nowMinutes = now.getHours() * 60 + now.getMinutes();
    if (nowMinutes < startMinutes) return false;
  }
  if (promotion.end_time) {
    const [eh, em] = promotion.end_time.split(":").map((v: string) => parseInt(v, 10) || 0);
    const endMinutes = eh * 60 + em;
    const nowMinutes = now.getHours() * 60 + now.getMinutes();
    if (nowMinutes > endMinutes) return false;
  }
  return true;
}

/** Preço com desconto percentual ou fixo da promoção. */
export function computeDiscountedPrice(basePrice: number, promotion: any): number {
  if (!promotion) return basePrice;
  if (promotion.discount_type === 'percentage') {
    return Math.max(0, Number(basePrice) * (1 - Number(promotion.discount_value) / 100));
  }
  if (promotion.discount_type === 'fixed') {
    return Math.max(0, Number(basePrice) - Number(promotion.discount_value));
  }
  return basePrice;
}
