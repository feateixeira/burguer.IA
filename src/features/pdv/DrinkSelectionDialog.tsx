import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { Product } from "./types";

interface DrinkSelectionDialogProps {
  showDrinkDialog: boolean;
  setShowDrinkDialog: (v: boolean) => void;
  pendingComboAsProduct: Product | null;
  products: Product[];
  isComboDrink: (product: Product | null) => boolean;
  selectedDrink: Product | null;
  setSelectedDrink: (p: Product | null) => void;
  setComboDrinkItem: (v: null) => void;
  setPendingComboAsProduct: (p: Product | null) => void;
  handleDrinkConfirm: () => void;
}

/** Escolha da bebida de um combo. */
export function DrinkSelectionDialog({ showDrinkDialog, setShowDrinkDialog, pendingComboAsProduct, products, isComboDrink, selectedDrink, setSelectedDrink, setComboDrinkItem, setPendingComboAsProduct, handleDrinkConfirm }: DrinkSelectionDialogProps) {
  return (
    <Dialog open={showDrinkDialog} onOpenChange={setShowDrinkDialog}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Escolha da Bebida</DialogTitle>
          <DialogDescription>
            {pendingComboAsProduct?.name} - Selecione a bebida desejada
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-3 max-h-96 overflow-y-auto">
            <Label className="text-sm font-medium">Bebidas disponíveis:</Label>
            {products.filter(p => isComboDrink(p)).map((drink) => (
              <div
                key={drink.id}
                className={`flex items-center justify-between p-3 border rounded-lg cursor-pointer transition-colors ${selectedDrink?.id === drink.id
                  ? 'bg-primary text-primary-foreground'
                  : 'hover:bg-accent'
                  }`}
                onClick={() => setSelectedDrink(drink)}
              >
                <div className="flex items-center space-x-3">
                  <div className={`w-4 h-4 rounded-full border-2 ${selectedDrink?.id === drink.id
                    ? 'bg-primary-foreground border-primary-foreground'
                    : 'border-current'
                    }`}>
                    {selectedDrink?.id === drink.id && (
                      <div className="w-full h-full rounded-full bg-primary-foreground" />
                    )}
                  </div>
                  <div>
                    <Label className={`text-sm font-medium cursor-pointer ${selectedDrink?.id === drink.id ? 'text-primary-foreground' : ''
                      }`}>
                      {drink.name}
                    </Label>
                    <p className={`text-xs ${selectedDrink?.id === drink.id ? 'text-primary-foreground/70' : 'text-muted-foreground'}`}>
                      R$ {drink.price.toFixed(2)}
                    </p>
                  </div>
                </div>
              </div>
            ))}
            {products.filter(p => isComboDrink(p)).length === 0 && (
              <p className="text-sm text-muted-foreground text-center py-4">
                Nenhuma bebida disponível para combos
              </p>
            )}
          </div>

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => {
              setShowDrinkDialog(false);
              setSelectedDrink(null);
              setComboDrinkItem(null);
              setPendingComboAsProduct(null);
            }}>
              Cancelar
            </Button>
            <Button onClick={handleDrinkConfirm} disabled={!selectedDrink}>
              Continuar
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
