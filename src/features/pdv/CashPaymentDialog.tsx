import { formatCurrency } from "@/utils/currency";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { CustomerWithGroups } from "./types";

interface CashPaymentDialogProps {
  showCashModal: boolean;
  setShowCashModal: (v: boolean) => void;
  selectedCustomer: CustomerWithGroups | null;
  calculateDiscountedTotal: () => number;
  calculateTotal: () => number;
  cashGiven: number;
  setCashGiven: (v: number) => void;
  cashChange: number;
  setCashChange: (v: number) => void;
  handleCheckout: () => void | Promise<void>;
}

/** Pagamento em dinheiro: valor recebido e troco. */
export function CashPaymentDialog({ showCashModal, setShowCashModal, selectedCustomer, calculateDiscountedTotal, calculateTotal, cashGiven, setCashGiven, cashChange, setCashChange, handleCheckout }: CashPaymentDialogProps) {
  return (
    <Dialog open={showCashModal} onOpenChange={setShowCashModal}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Pagamento em Dinheiro</DialogTitle>
          <DialogDescription>
            Informe o valor recebido para calcular o troco automaticamente.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label>Total da venda</Label>
            <div className="mt-1 text-lg font-semibold">
              {formatCurrency((selectedCustomer && selectedCustomer.groups.length > 0 ? calculateDiscountedTotal() : calculateTotal()))}
            </div>
          </div>
          <div>
            <Label htmlFor="cash-given">Valor recebido</Label>
            <Input
              id="cash-given"
              type="number"
              step="0.01"
              value={Number.isNaN(cashGiven) ? '' : cashGiven}
              onChange={(e) => {
                const val = parseFloat(e.target.value || '0');
                setCashGiven(val);
                const total = selectedCustomer && selectedCustomer.groups.length > 0 ? calculateDiscountedTotal() : calculateTotal();
                setCashChange(Math.max(0, val - Number(total)));
              }}
            />
          </div>
          <div>
            <Label>Troco</Label>
            <div className="mt-1 text-lg font-semibold">
              {formatCurrency(Math.max(0, cashChange))}
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setShowCashModal(false)}>Cancelar</Button>
            <Button onClick={() => {
              // Confirma e finaliza
              setShowCashModal(false);
              handleCheckout();
            }}>Confirmar e Finalizar</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
