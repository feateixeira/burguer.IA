import { Button } from "@/components/ui/button";
import { Plus, Minus, X } from "lucide-react";
import type { Addon, CartItem } from "./types";

interface CartItemsProps {
  cart: CartItem[];
  updateQuantity: (productId: string, notes: string | undefined, quantity: number, addons?: Addon[]) => void;
  removeFromCart: (productId: string, notes?: string, addons?: Addon[]) => void;
}

/** Itens do carrinho com quantidade, adicionais e observações. */
export function CartItems({ cart, updateQuantity, removeFromCart }: CartItemsProps) {
  return (
    <>
      <div className="space-y-2 max-h-64 overflow-y-auto">
        {cart.map((item, idx) => {
          const itemAddonsKey = item.addons && item.addons.length > 0
            ? item.addons.map(a => `${a.id}-${a.quantity}`).sort().join(',')
            : '';
          const itemKey = `${item.id}-${item.notes || ''}-${itemAddonsKey}-${idx}`;
          return (
            <div key={itemKey} className="flex items-center justify-between p-2 border rounded">
              <div className="flex-1">
                <p className="text-sm font-medium">{item.name}</p>
                <p className="text-xs text-muted-foreground">
                  {item.originalPrice ? (
                    <>
                      <span className="font-semibold text-green-700 dark:text-green-300">R$ {item.price.toFixed(2)}</span>
                      <span className="ml-2 line-through">R$ {Number(item.originalPrice).toFixed(2)}</span>
                    </>
                  ) : (
                    <>R$ {item.price.toFixed(2)}</>
                  )}
                  {item.saucePrice ? ` + R$ ${item.saucePrice.toFixed(2)} (molhos)` : ''}
                  {item.addons && item.addons.length > 0 && (
                    <>
                      {' + R$ '}
                      {item.addons.reduce((sum, addon) => sum + (addon.price * addon.quantity), 0).toFixed(2)}
                      {' (adicionais)'}
                    </>
                  )}
                  {' cada'}
                </p>
                {item.addons && item.addons.length > 0 && (
                  <p className="text-xs text-blue-600 dark:text-blue-400 mt-1">
                    Adicionais: {item.addons.map(a => `${a.quantity}x ${a.name}`).join(', ')}
                  </p>
                )}
                {item.promotionName && (
                  <p className="text-[10px] text-green-700 dark:text-green-300">Promoção: {item.promotionName}</p>
                )}
                {item.notes && (
                  <p className="text-xs text-orange-600 mt-1">
                    {item.notes}
                  </p>
                )}
              </div>

              <div className="flex items-center space-x-2">
                <Button
                  variant="outline"
                  size="icon"
                  className="h-6 w-6"
                  onClick={() => updateQuantity(item.id, item.notes, item.quantity - 1, item.addons)}
                >
                  <Minus className="h-3 w-3" />
                </Button>

                <span className="text-sm w-8 text-center">{item.quantity}</span>

                <Button
                  variant="outline"
                  size="icon"
                  className="h-6 w-6"
                  onClick={() => updateQuantity(item.id, item.notes, item.quantity + 1, item.addons)}
                >
                  <Plus className="h-3 w-3" />
                </Button>

                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6"
                  onClick={() => removeFromCart(item.id, item.notes, item.addons)}
                >
                  <X className="h-3 w-3" />
                </Button>
              </div>
            </div>
          );
        })}
      </div>

      {cart.length === 0 && (
        <div className="text-center py-8">
          <p className="text-muted-foreground">Carrinho vazio</p>
        </div>
      )}
    </>
  );
}
