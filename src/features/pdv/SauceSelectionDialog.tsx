import { formatCurrency } from "@/utils/currency";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import type { Product } from "./types";

interface SauceSelectionDialogProps {
  showSauceDialog: boolean;
  setShowSauceDialog: (v: boolean) => void;
  selectedProduct: Product | null;
  freeSauceCountFor: (product: Product | null) => number;
  sauceOptions: string[];
  selectedSauces: string[];
  handleSauceToggle: (sauce: string, checked: boolean) => void;
  calculateSaucePrice: (product: Product, selectedSauces: string[]) => number;
  sauceNote: string;
  setSauceNote: (v: string) => void;
  handleSauceConfirm: () => void;
}

/** Escolha dos molhos do hambúrguer (grátis + extras). */
export function SauceSelectionDialog({ showSauceDialog, setShowSauceDialog, selectedProduct, freeSauceCountFor, sauceOptions, selectedSauces, handleSauceToggle, calculateSaucePrice, sauceNote, setSauceNote, handleSauceConfirm }: SauceSelectionDialogProps) {
  return (
    <Dialog open={showSauceDialog} onOpenChange={setShowSauceDialog}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Escolha dos Molhos</DialogTitle>
          <DialogDescription>
            {selectedProduct?.name} - {freeSauceCountFor(selectedProduct)} molho{freeSauceCountFor(selectedProduct) === 1 ? '' : 's'} grátis, R$ 2,00 por adicional
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-3">
            <Label className="text-sm font-medium">Molhos disponíveis:</Label>
            {sauceOptions.map((sauce) => (
              <div key={sauce} className="flex items-center space-x-2">
                <Checkbox
                  id={sauce}
                  checked={selectedSauces.includes(sauce)}
                  onCheckedChange={(checked) => handleSauceToggle(sauce, !!checked)}
                />
                <Label htmlFor={sauce} className="text-sm cursor-pointer">
                  {sauce}
                </Label>
              </div>
            ))}
          </div>

          {selectedSauces.length > 0 && (
            <div className="p-3 bg-muted rounded-lg">
              <p className="text-sm font-medium">Molhos selecionados: {selectedSauces.length}</p>
              <p className="text-xs text-muted-foreground">
                Grátis: {freeSauceCountFor(selectedProduct)} |
                Pagos: {Math.max(0, selectedSauces.length - freeSauceCountFor(selectedProduct))} |
                Valor extra: {formatCurrency(selectedProduct ? calculateSaucePrice(selectedProduct, selectedSauces) : 0)}
              </p>
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="custom-sauce">Observação adicional:</Label>
            <Textarea
              id="custom-sauce"
              placeholder="Ex: Pouco molho, molho à parte, etc..."
              value={sauceNote}
              onChange={(e) => setSauceNote(e.target.value)}
              rows={2}
            />
          </div>

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setShowSauceDialog(false)}>
              Cancelar
            </Button>
            <Button onClick={handleSauceConfirm}>
              Adicionar ao Carrinho
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
