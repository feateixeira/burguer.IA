import { Button } from "@/components/ui/button";
import { Receipt } from "lucide-react";
import { formatCurrency } from "@/utils/currency";
import type { CartItem, CustomerWithGroups } from "./types";

interface CartTotalsProps {
  cart: CartItem[];
  deliveryFee: number;
  includeDelivery: boolean;
  freeDeliveryPromotionId: string | null;
  selectedCustomer: CustomerWithGroups | null;
  paymentMethod: string;
  useSplitPayment: boolean;
  setShowCashModal: (v: boolean) => void;
  setCashGiven: (v: number) => void;
  setCashChange: (v: number) => void;
  getCustomerDiscount: () => { percentage: number; amount: number };
  calculateDiscountedTotal: () => number;
  calculateSubtotal: () => number;
  calculateTotal: () => number;
  handleCheckout: () => void | Promise<void>;
}

/** Subtotal, descontos, entrega, total e botão de finalizar. */
export function CartTotals({ cart, deliveryFee, includeDelivery, freeDeliveryPromotionId, selectedCustomer, paymentMethod, useSplitPayment, setShowCashModal, setCashGiven, setCashChange, getCustomerDiscount, calculateDiscountedTotal, calculateSubtotal, calculateTotal, handleCheckout }: CartTotalsProps) {
  return (
    <>
      {cart.length > 0 && (
        <div className="space-y-3">
          <div className="space-y-1 text-sm">
            <div className="flex justify-between text-muted-foreground">
              <span>Subtotal</span>
              <span className="tabular-nums">{formatCurrency(calculateSubtotal())}</span>
            </div>
            {includeDelivery && (
              <div className="flex justify-between text-muted-foreground">
                <span>Entrega</span>
                {freeDeliveryPromotionId ? (
                  <span className="font-medium text-success">Grátis</span>
                ) : (
                  <span className="tabular-nums">{formatCurrency(deliveryFee)}</span>
                )}
              </div>
            )}
            {selectedCustomer && selectedCustomer.groups.length > 0 && (() => {
              const discount = getCustomerDiscount();
              const subtotal = calculateSubtotal();
              let discountValue = 0;
              if (discount.percentage > 0) {
                discountValue = subtotal * (discount.percentage / 100);
              }
              if (discount.amount > 0) {
                discountValue = Math.max(discountValue, discount.amount);
              }

              return discountValue > 0 ? (
                <div className="flex justify-between text-success">
                  <span>Desconto do grupo</span>
                  <span className="tabular-nums">- {formatCurrency(discountValue)}</span>
                </div>
              ) : null;
            })()}
            <div className="flex items-baseline justify-between pt-1">
              <span className="font-medium">Total</span>
              <span className="font-display text-3xl font-semibold tracking-tight">
                {formatCurrency(selectedCustomer && selectedCustomer.groups.length > 0 ? calculateDiscountedTotal() : calculateTotal())}
              </span>
            </div>
          </div>

          <Button
            variant="highlight"
            size="lg"
            className="w-full"
            onClick={() => {
              const total = selectedCustomer && selectedCustomer.groups.length > 0 ?
                calculateDiscountedTotal() : calculateTotal();
              if (!useSplitPayment && paymentMethod === 'dinheiro') {
                setCashGiven(Number(total));
                setCashChange(0);
                setShowCashModal(true);
              } else {
                handleCheckout();
              }
            }}
          >
            <Receipt className="mr-2 h-5 w-5" />
            Finalizar venda
          </Button>
        </div>
      )}
    </>
  );
}
