import { Minus, Plus, ShoppingCart, Trash2 } from "lucide-react";
import { formatCurrency } from "@/utils/currency";
import type { Addon, CartItem } from "./types";

interface CartItemsProps {
  cart: CartItem[];
  updateQuantity: (productId: string, notes: string | undefined, quantity: number, addons?: Addon[]) => void;
  removeFromCart: (productId: string, notes?: string, addons?: Addon[]) => void;
}

const stepButton =
  "flex h-9 w-9 items-center justify-center rounded-md transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** Itens do carrinho com quantidade, adicionais e observações. */
export function CartItems({ cart, updateQuantity, removeFromCart }: CartItemsProps) {
  if (cart.length === 0) {
    return (
      <div className="rounded-xl border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
        <ShoppingCart className="mx-auto mb-2 h-6 w-6" />
        Toque em um produto para começar a venda
      </div>
    );
  }

  return (
    <ul className="divide-y">
      {cart.map((item, idx) => {
        const addonsTotal = (item.addons ?? []).reduce((sum, addon) => sum + addon.price * addon.quantity, 0);
        const unitPrice = item.price + (item.saucePrice ?? 0) + addonsTotal;
        const addonsKey = (item.addons ?? []).map((a) => `${a.id}-${a.quantity}`).sort().join(",");
        return (
          <li key={`${item.id}-${item.notes || ""}-${addonsKey}-${idx}`} className="py-3 first:pt-0">
            <div className="flex items-start justify-between gap-3">
              <p className="text-sm font-medium leading-snug">{item.name}</p>
              <p className="shrink-0 text-sm font-semibold tabular-nums">{formatCurrency(unitPrice * item.quantity)}</p>
            </div>
            {item.addons && item.addons.length > 0 && (
              <p className="mt-0.5 text-sm text-muted-foreground">
                + {item.addons.map((a) => `${a.quantity}x ${a.name}`).join(", ")} ({formatCurrency(addonsTotal)})
              </p>
            )}
            {item.saucePrice ? <p className="mt-0.5 text-sm text-muted-foreground">+ molhos ({formatCurrency(item.saucePrice)})</p> : null}
            {item.notes && <p className="mt-0.5 whitespace-pre-line text-sm text-warning">{item.notes}</p>}
            {item.promotionName && <p className="mt-0.5 text-sm text-success">Promoção: {item.promotionName}</p>}
            <div className="mt-2 flex items-center justify-between">
              <div className="flex items-center rounded-lg border">
                <button type="button" aria-label={`Diminuir ${item.name}`} className={stepButton} onClick={() => updateQuantity(item.id, item.notes, item.quantity - 1, item.addons)}>
                  <Minus className="h-4 w-4" />
                </button>
                <span className="w-8 text-center text-sm font-semibold tabular-nums">{item.quantity}</span>
                <button type="button" aria-label={`Aumentar ${item.name}`} className={stepButton} onClick={() => updateQuantity(item.id, item.notes, item.quantity + 1, item.addons)}>
                  <Plus className="h-4 w-4" />
                </button>
              </div>
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                {item.originalPrice && <span className="line-through">{formatCurrency(item.originalPrice)}</span>}
                <span className="tabular-nums">{formatCurrency(unitPrice)} cada</span>
                <button
                  type="button"
                  aria-label={`Remover ${item.name}`}
                  className={`${stepButton} hover:bg-destructive/10 hover:text-destructive`}
                  onClick={() => removeFromCart(item.id, item.notes, item.addons)}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
