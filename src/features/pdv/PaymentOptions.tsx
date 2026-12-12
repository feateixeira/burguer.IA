import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import type { CustomerWithGroups } from "./types";

interface PaymentOptionsProps {
  selectedCustomer: CustomerWithGroups | null;
  paymentMethod: string;
  setPaymentMethod: (v: string) => void;
  useSplitPayment: boolean;
  setUseSplitPayment: (v: boolean) => void;
  paymentMethod2: string;
  setPaymentMethod2: (v: string) => void;
  paymentAmount1: string;
  setPaymentAmount1: (v: string) => void;
  paymentAmount2: string;
  setPaymentAmount2: (v: string) => void;
  calculateDiscountedTotal: () => number;
  calculateTotal: () => number;
}

/** Forma de pagamento, inclusive dividida em duas. */
export function PaymentOptions({ selectedCustomer, paymentMethod, setPaymentMethod, useSplitPayment, setUseSplitPayment, paymentMethod2, setPaymentMethod2, paymentAmount1, setPaymentAmount1, paymentAmount2, setPaymentAmount2, calculateDiscountedTotal, calculateTotal }: PaymentOptionsProps) {
  return (
    <>
      {!useSplitPayment && (
        <div className="space-y-2">
          <Label className="text-sm font-medium">Forma de Pagamento</Label>
          <select
            value={paymentMethod}
            onChange={(e) => setPaymentMethod(e.target.value)}
            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <option value="">Selecione...</option>
            <option value="dinheiro">Dinheiro</option>
            <option value="cartao">Cartão</option>
            <option value="pix">PIX</option>
          </select>
        </div>
      )}

      {/* Pagamento em duas formas */}
      <div className="flex items-center space-x-2">
        <Checkbox
          id="useSplitPayment"
          checked={useSplitPayment}
          onCheckedChange={(checked) => {
            setUseSplitPayment(checked === true);
            if (checked !== true) {
              // Limpar campos de pagamento dividido ao desativar
              setPaymentMethod("");
              setPaymentMethod2("");
              setPaymentAmount1("");
              setPaymentAmount2("");
            } else {
              // Ao ativar pagamento dividido, definir dinheiro como padrão para a primeira forma
              if (!paymentMethod) {
                setPaymentMethod("dinheiro");
              }
              // Limpar valores ao ativar pagamento dividido
              const total = selectedCustomer && selectedCustomer.groups.length > 0 ? calculateDiscountedTotal() : calculateTotal();
              setPaymentAmount1("");
              setPaymentAmount2("");
            }
          }}
        />
        <Label htmlFor="useSplitPayment" className="text-sm font-normal cursor-pointer">
          Pagamento em duas formas (ex.: dinheiro + PIX)
        </Label>
      </div>

      {useSplitPayment && (
        <div className="space-y-3 p-3 border rounded-md bg-muted/40">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label className="text-xs">1ª forma</Label>
              <select
                value={paymentMethod || "dinheiro"}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="flex h-9 w-full rounded-md border border-input bg-background px-2 py-1 text-sm"
              >
                <option value="dinheiro">Dinheiro</option>
                <option value="cartao">Cartão</option>
                <option value="pix">PIX</option>
              </select>
            </div>
            <div>
              <Label className="text-xs">Valor 1 (R$)</Label>
              <Input
                type="text"
                inputMode="decimal"
                placeholder="0,00"
                value={paymentAmount1}
                onChange={(e) => {
                  setPaymentAmount1(e.target.value);
                  const total = selectedCustomer && selectedCustomer.groups.length > 0 ? calculateDiscountedTotal() : calculateTotal();
                  const v1 = parseFloat(e.target.value.replace(",", ".")) || 0;
                  if (v1 > 0 && v1 < total) setPaymentAmount2((total - v1).toFixed(2));
                }}
                className="h-9"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label className="text-xs">2ª forma</Label>
              <select
                value={paymentMethod2}
                onChange={(e) => setPaymentMethod2(e.target.value)}
                className="flex h-9 w-full rounded-md border border-input bg-background px-2 py-1 text-sm"
              >
                <option value="">Selecione...</option>
                <option value="dinheiro">Dinheiro</option>
                <option value="cartao">Cartão</option>
                <option value="pix">PIX</option>
              </select>
            </div>
            <div>
              <Label className="text-xs">Valor 2 (R$)</Label>
              <Input
                type="text"
                inputMode="decimal"
                placeholder="0,00"
                value={paymentAmount2}
                onChange={(e) => {
                  setPaymentAmount2(e.target.value);
                  const total = selectedCustomer && selectedCustomer.groups.length > 0 ? calculateDiscountedTotal() : calculateTotal();
                  const v2 = parseFloat(e.target.value.replace(",", ".")) || 0;
                  if (v2 > 0 && v2 < total) setPaymentAmount1((total - v2).toFixed(2));
                }}
                className="h-9"
              />
            </div>
          </div>
          {paymentAmount1 && paymentAmount2 && (() => {
            const total = selectedCustomer && selectedCustomer.groups.length > 0 ? calculateDiscountedTotal() : calculateTotal();
            const v1 = parseFloat(String(paymentAmount1).replace(",", ".")) || 0;
            const v2 = parseFloat(String(paymentAmount2).replace(",", ".")) || 0;
            const diff = Math.abs(v1 + v2 - total);
            return diff > 0.01 ? (
              <p className="text-xs text-red-600">Soma deve ser R$ {total.toFixed(2)}</p>
            ) : null;
          })()}
        </div>
      )}
    </>
  );
}
