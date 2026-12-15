import { Banknote, CreditCard, QrCode } from "lucide-react";
import { cn } from "@/lib/utils";

const METHODS = [
  { value: "dinheiro", label: "Dinheiro", icon: Banknote },
  { value: "cartao", label: "Cartão", icon: CreditCard },
  { value: "pix", label: "PIX", icon: QrCode },
];

/** Escolha da forma de pagamento em um toque. */
export function PaymentMethodButtons({ value, onChange, label }: { value: string; onChange: (value: string) => void; label: string }) {
  return (
    <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label={label}>
      {METHODS.map(({ value: method, label: name, icon: Icon }) => {
        const active = value === method;
        return (
          <button
            key={method}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(method)}
            className={cn(
              "flex h-11 items-center justify-center gap-1.5 rounded-lg border px-1 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              active ? "border-primary bg-primary text-primary-foreground" : "border-input bg-card hover:border-primary/40 hover:bg-accent",
            )}
          >
            <Icon className="h-4 w-4 shrink-0" />
            {name}
          </button>
        );
      })}
    </div>
  );
}
