import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { Truck } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatCurrency } from "@/utils/currency";
import { checkFreeDeliveryPromotion } from "@/utils/freeDeliveryPromotion";

interface DeliveryOptionsProps {
  includeDelivery: boolean;
  setIncludeDelivery: (v: boolean) => void;
  deliveryFee: number;
  setDeliveryFee: (v: number) => void;
  establishmentSettings: any;
  establishmentId: string | null;
  setFreeDeliveryPromotionId: (v: string | null) => void;
  deliveryBoys: any[];
  selectedDeliveryBoy: string;
  setSelectedDeliveryBoy: (v: string) => void;
  loadDeliveryBoys: () => Promise<void>;
}

/** Entrega: liga/desliga, taxa, frete grátis e motoboy. */
export function DeliveryOptions({ includeDelivery, setIncludeDelivery, deliveryFee, setDeliveryFee, establishmentSettings, establishmentId, setFreeDeliveryPromotionId, deliveryBoys, selectedDeliveryBoy, setSelectedDeliveryBoy, loadDeliveryBoys }: DeliveryOptionsProps) {
  return (
    <>
      <div className="flex h-12 items-center justify-between rounded-lg border px-3">
        <div className="flex items-center space-x-2">
          <Truck className="h-4 w-4" />
          <Label htmlFor="delivery-toggle">Entrega</Label>
        </div>
        <div className="flex items-center gap-2">
          {/* Reserva de espaço para não empurrar o switch ao mostrar o valor */}
          <span className={cn("text-sm text-muted-foreground w-20 text-right tabular-nums transition-opacity", includeDelivery ? "opacity-100" : "opacity-0")}>
            {formatCurrency(deliveryFee)}
          </span>
          <Switch
            id="delivery-toggle"
            checked={includeDelivery}
            onCheckedChange={async (checked) => {
              setIncludeDelivery(checked);
              if (checked) {
                loadDeliveryBoys();
                // Verificar se há promoção de frete grátis ativa
                if (establishmentId) {
                  const promotionId = await checkFreeDeliveryPromotion(establishmentId);
                  setFreeDeliveryPromotionId(promotionId);
                  if (promotionId) {
                    toast.success("Frete grátis aplicado!");
                  }
                }
              } else {
                setSelectedDeliveryBoy("");
                setFreeDeliveryPromotionId(null);
                setDeliveryFee(Number((establishmentSettings as any)?.delivery_fee) || 0);
              }
            }}
          />
        </div>
      </div>

      {/* Delivery Boy Selection */}
      {includeDelivery && (
        <div className="space-y-2">
          <Label htmlFor="delivery-boy" className="text-sm font-medium">Motoboy</Label>
          {deliveryBoys.length === 0 ? (
            <div className="p-3 border rounded-lg bg-muted/50">
              <p className="text-sm text-muted-foreground">
                Nenhum motoboy cadastrado. Cadastre em Configurações → Delivery
              </p>
            </div>
          ) : (
            <Select
              value={selectedDeliveryBoy || undefined}
              onValueChange={(boyId) => {
                setSelectedDeliveryBoy(boyId);
                const boy = deliveryBoys.find((b) => b.id === boyId);
                if (boy) {
                  setDeliveryFee(Number(boy.delivery_fee) || 0);
                } else {
                  setDeliveryFee(Number((establishmentSettings as any)?.delivery_fee) || 0);
                }
              }}
            >
              <SelectTrigger id="delivery-boy">
                <SelectValue placeholder="Selecione o motoboy" />
              </SelectTrigger>
              <SelectContent>
                {deliveryBoys.map((boy) => (
                  <SelectItem key={boy.id} value={boy.id}>
                    {boy.name}
                    {boy.daily_rate > 0 && ` (Diária: R$ ${boy.daily_rate.toFixed(2)})`}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>
      )}
    </>
  );
}
