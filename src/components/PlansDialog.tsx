import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { openSalesWhatsApp } from "@/lib/contact";

const PLANS = [
  {
    name: "Standard",
    price: 160,
    features: ["Produtos, clientes e pedidos", "PDV, caixa e relatórios", "Gestão de equipe"],
  },
  {
    name: "Gold",
    price: 180,
    features: ["Tudo do Standard", "Assistente de negócios com IA", "Análises e recomendações"],
  },
  {
    name: "Premium",
    price: 220,
    features: ["Tudo do Gold", "WhatsApp integrado", "Suporte prioritário"],
  },
];

/** Planos do burguer.IA, abertos a partir da tela de login. */
export function PlansDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-4xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Planos</DialogTitle>
          <DialogDescription>A contratação é feita pelo WhatsApp.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 md:grid-cols-3">
          {PLANS.map((plan) => (
            <section key={plan.name} className="flex flex-col rounded-xl border p-5">
              <h3 className="font-semibold">{plan.name}</h3>
              <p className="mt-1 font-display text-3xl font-semibold tabular-nums">
                R$ {plan.price}
                <span className="font-sans text-sm font-normal text-muted-foreground"> /mês</span>
              </p>
              <ul className="my-5 flex-1 space-y-2 text-sm">
                {plan.features.map((feature) => (
                  <li key={feature} className="flex gap-2">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                    {feature}
                  </li>
                ))}
              </ul>
              <Button
                variant="outline"
                onClick={() => openSalesWhatsApp(`Olá! Gostaria de contratar o Plano ${plan.name} do burguer.IA.`)}
              >
                Contratar {plan.name}
              </Button>
            </section>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
