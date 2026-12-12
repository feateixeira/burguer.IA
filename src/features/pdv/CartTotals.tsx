import { Button } from "@/components/ui/button";
import { Receipt } from "lucide-react";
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
        <div className="border-t pt-4 space-y-4">
          <div className="space-y-2">
            <div className="flex justify-between">
              <span>Subtotal:</span>
              <span>R$ {calculateSubtotal().toFixed(2)}</span>
            </div>
            {includeDelivery && (
              <div className="flex justify-between">
                <span>Taxa de entrega:</span>
                <span>
                  {freeDeliveryPromotionId ? (
                    <span className="text-green-600 font-semibold">Grátis</span>
                  ) : (
                    `R$ ${deliveryFee.toFixed(2)}`
                  )}
                </span>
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
                <div className="flex justify-between text-green-600">
                  <span>Desconto do grupo:</span>
                  <span>- R$ {discountValue.toFixed(2)}</span>
                </div>
              ) : null;
            })()}
            <div className="flex justify-between text-lg font-bold border-t pt-2">
              <span>Total:</span>
              <span>R$ {selectedCustomer && selectedCustomer.groups.length > 0 ? calculateDiscountedTotal().toFixed(2) : calculateTotal().toFixed(2)}</span>
            </div>
          </div>

          <Button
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
            <Receipt className="mr-2 h-4 w-4" />
            Finalizar Venda
          </Button>
        </div>
      )}
    </>
  );
}
