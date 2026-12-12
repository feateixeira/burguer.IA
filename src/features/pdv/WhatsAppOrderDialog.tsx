import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Receipt } from "lucide-react";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import type { CustomerWithGroups } from "./types";

interface WhatsAppOrderDialogProps {
  whatsappDialogOpen: boolean;
  setWhatsappDialogOpen: (v: boolean) => void;
  whatsappOrderText: string;
  setWhatsappOrderText: (v: string) => void;
  whatsappSelectedCustomer: CustomerWithGroups | null;
  setWhatsappSelectedCustomer: (c: CustomerWithGroups | null) => void;
  whatsappCustomerSearch: string;
  setWhatsappCustomerSearch: (v: string) => void;
  showWhatsappCustomerDropdown: boolean;
  setShowWhatsappCustomerDropdown: (v: boolean) => void;
  getWhatsappFilteredCustomers: () => CustomerWithGroups[];
  selectWhatsappCustomer: (c: CustomerWithGroups) => void;
  handleWhatsAppOrderSubmit: () => void | Promise<void>;
}

/** Importa um pedido colado do WhatsApp (F9). */
export function WhatsAppOrderDialog({ whatsappDialogOpen, setWhatsappDialogOpen, whatsappOrderText, setWhatsappOrderText, whatsappSelectedCustomer, setWhatsappSelectedCustomer, whatsappCustomerSearch, setWhatsappCustomerSearch, showWhatsappCustomerDropdown, setShowWhatsappCustomerDropdown, getWhatsappFilteredCustomers, selectWhatsappCustomer, handleWhatsAppOrderSubmit }: WhatsAppOrderDialogProps) {
  return (
    <Dialog open={whatsappDialogOpen} onOpenChange={setWhatsappDialogOpen}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Receipt className="h-5 w-5" />
            Importar Pedido do WhatsApp (F9)
          </DialogTitle>
          <DialogDescription>
            Cole o texto do pedido recebido pelo WhatsApp. O sistema irá processar e imprimir automaticamente.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          {/* Customer Search in WhatsApp Dialog */}
          <div className="space-y-2">
            <Label htmlFor="whatsapp-customer">Cliente (opcional)</Label>
            <div className="relative">
              <Input
                id="whatsapp-customer"
                placeholder="Buscar cliente cadastrado ou digitar nome..."
                value={whatsappCustomerSearch}
                onChange={(e) => {
                  setWhatsappCustomerSearch(e.target.value);
                  setShowWhatsappCustomerDropdown(e.target.value.length > 0);
                  if (e.target.value === "") {
                    setWhatsappSelectedCustomer(null);
                  }
                }}
                onFocus={() => setShowWhatsappCustomerDropdown(whatsappCustomerSearch.length > 0)}
              />

              {showWhatsappCustomerDropdown && getWhatsappFilteredCustomers().length > 0 && (
                <div className="absolute z-50 w-full mt-1 bg-background border rounded-md shadow-lg max-h-48 overflow-y-auto">
                  {getWhatsappFilteredCustomers().map((customer) => (
                    <div
                      key={customer.id}
                      className="p-2 hover:bg-accent cursor-pointer"
                      onClick={() => selectWhatsappCustomer(customer)}
                    >
                      <div className="flex justify-between items-center">
                        <div>
                          <p className="text-sm font-medium">{customer.name}</p>
                          {customer.phone && (
                            <p className="text-xs text-muted-foreground">{customer.phone}</p>
                          )}
                        </div>
                        {customer.groups.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {customer.groups.map((group) => (
                              <Badge key={group.id} variant="secondary" className="text-xs">
                                {group.discount_percentage > 0 && `${group.discount_percentage}%`}
                                {group.discount_amount > 0 && `R$ ${group.discount_amount}`}
                              </Badge>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {whatsappSelectedCustomer && (
              <div className="p-2 bg-green-50 dark:bg-green-950 border border-green-200 dark:border-green-800 rounded">
                <div className="flex justify-between items-center">
                  <div>
                    <p className="text-sm font-medium text-green-800 dark:text-green-200">
                      Cliente selecionado: {whatsappSelectedCustomer.name}
                    </p>
                    {whatsappSelectedCustomer.phone && (
                      <p className="text-xs text-green-600 dark:text-green-400">{whatsappSelectedCustomer.phone}</p>
                    )}
                  </div>
                  {whatsappSelectedCustomer.groups.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {whatsappSelectedCustomer.groups.map((group) => (
                        <Badge key={group.id} variant="secondary" className="text-xs">
                          {group.name}: {group.discount_percentage > 0 && `${group.discount_percentage}%`}
                          {group.discount_amount > 0 && `R$ ${group.discount_amount}`}
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="whatsapp-order">Pedido do WhatsApp</Label>
            <Textarea
              id="whatsapp-order"
              placeholder="Cole aqui o pedido completo recebido pelo WhatsApp..."
              value={whatsappOrderText}
              onChange={(e) => setWhatsappOrderText(e.target.value)}
              className="min-h-[300px] font-mono text-sm"
            />
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              className="flex-1"
              onClick={() => {
                setWhatsappDialogOpen(false);
                setWhatsappOrderText("");
                setWhatsappSelectedCustomer(null);
                setWhatsappCustomerSearch("");
              }}
            >
              Cancelar
            </Button>
            <Button className="flex-1" onClick={handleWhatsAppOrderSubmit}>
              <Receipt className="mr-2 h-4 w-4" />
              Processar e Imprimir
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
