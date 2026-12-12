/** Tipos do PDV. */

export interface Product {
  id: string;
  name: string;
  price: number;
  description?: string;
  image_url?: string;
  category_id?: string;
  tags?: unknown;
  customizations?: unknown;
}

export interface CustomerWithGroups {
  id: string;
  name: string;
  phone?: string;
  address?: string;
  groups: {
    id: string;
    name: string;
    discount_percentage: number;
    discount_amount: number;
  }[];
}

export interface Addon {
  id: string;
  name: string;
  description?: string;
  price: number;
  quantity: number;
}

export interface CartItem extends Product {
  quantity: number;
  notes?: string;
  saucePrice?: number;
  originalPrice?: number; // preço antes da promoção
  promotionId?: string;
  promotionName?: string;
  addons?: Addon[]; // adicionais selecionados
}

/** Preço promocional aplicado a um produto. */
export interface AppliedPromotion {
  price: number;
  originalPrice: number;
  promotionId: string;
  promotionName: string;
}
