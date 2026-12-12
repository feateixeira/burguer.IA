import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import type { CustomerWithGroups } from "./types";

interface CustomerPickerProps {
  customerPhone: string;
  setCustomerPhone: (v: string) => void;
  setCustomerName: (v: string) => void;
  customerSearch: string;
  setCustomerSearch: (v: string) => void;
  selectedCustomer: CustomerWithGroups | null;
  setSelectedCustomer: (c: CustomerWithGroups | null) => void;
  showCustomerDropdown: boolean;
  setShowCustomerDropdown: (v: boolean) => void;
  getFilteredCustomers: () => CustomerWithGroups[];
  selectCustomer: (c: CustomerWithGroups) => void;
}

/** Busca de cliente (nome/telefone) com grupos de desconto. */
export function CustomerPicker({ customerPhone, setCustomerPhone, setCustomerName, customerSearch, setCustomerSearch, selectedCustomer, setSelectedCustomer, showCustomerDropdown, setShowCustomerDropdown, getFilteredCustomers, selectCustomer }: CustomerPickerProps) {
  return (
    <div className="space-y-2">
      <Label className="text-sm font-medium">Cliente</Label>
      <div className="relative">
        <Input
          placeholder="Nome do cliente ou buscar cadastrado..."
          value={customerSearch}
          onChange={(e) => {
            setCustomerSearch(e.target.value);
            setCustomerName(e.target.value);
            setShowCustomerDropdown(e.target.value.length > 0);
            if (e.target.value === "") {
              setSelectedCustomer(null);
            }
          }}
          onFocus={() => setShowCustomerDropdown(customerSearch.length > 0)}
        />

        {showCustomerDropdown && getFilteredCustomers().length > 0 && (
          <div className="absolute z-50 w-full mt-1 bg-background border rounded-md shadow-lg max-h-48 overflow-y-auto">
            {getFilteredCustomers().map((customer) => (
              <div
                key={customer.id}
                className="p-2 hover:bg-accent cursor-pointer"
                onClick={() => selectCustomer(customer)}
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

      {selectedCustomer && (
        <div className="p-2 bg-green-50 dark:bg-green-950 border border-green-200 dark:border-green-800 rounded">
          <div className="flex justify-between items-center">
            <div>
              <p className="text-sm font-medium text-green-800 dark:text-green-200">
                {selectedCustomer.name}
              </p>
              {selectedCustomer.phone && (
                <p className="text-xs text-green-600 dark:text-green-400">{selectedCustomer.phone}</p>
              )}
            </div>
            {selectedCustomer.groups.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {selectedCustomer.groups.map((group) => (
                  <Badge key={group.id} variant="secondary" className="text-xs">
                    {group.discount_percentage > 0 && `${group.discount_percentage}%`}
                    {group.discount_amount > 0 && `R$ ${group.discount_amount}`}
                  </Badge>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {!selectedCustomer && customerPhone && (
        <Input
          placeholder="Telefone (opcional)"
          value={customerPhone}
          onChange={(e) => setCustomerPhone(e.target.value)}
        />
      )}
    </div>
  );
}
