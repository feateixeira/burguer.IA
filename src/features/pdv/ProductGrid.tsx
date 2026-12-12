import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Plus, Search, ChevronDown, ChevronUp } from "lucide-react";
import type { AppliedPromotion, Product } from "./types";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";

interface ProductGridProps {
  searchTerm: string;
  setSearchTerm: (v: string) => void;
  combosOpen: boolean;
  setCombosOpen: (v: boolean) => void;
  combos: any[];
  handleProductClick: (product: Product) => void | Promise<void>;
  addComboToCart: (combo: any) => void;
  getProductsByCategory: () => Record<string, Product[]>;
  getAppliedPromotionForProduct: (product: Product) => AppliedPromotion | null;
}

/** Busca, produtos por categoria (com promoções) e combos do PDV. */
export function ProductGrid({ searchTerm, setSearchTerm, combosOpen, setCombosOpen, combos, handleProductClick, addComboToCart, getProductsByCategory, getAppliedPromotionForProduct }: ProductGridProps) {
  return (
    <div className="lg:col-span-2">
      <Card>
        <CardHeader>
          <div className="flex justify-between items-center">
            <CardTitle>Produtos</CardTitle>
            <div className="relative w-64">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                id="pdv-product-search"
                placeholder="Buscar produtos..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {(() => {
            const productsByCategory = getProductsByCategory();
            const hasProducts = Object.values(productsByCategory).some(products => products.length > 0);

            if (!hasProducts) {
              return (
                <div className="text-center py-8">
                  <p className="text-muted-foreground">Nenhum produto encontrado</p>
                </div>
              );
            }

            return (
              <div className="space-y-6">
                {Object.entries(productsByCategory).map(([categoryName, categoryProducts]) => {
                  if (categoryProducts.length === 0) return null;

                  return (
                    <div key={categoryName}>
                      <h3 className="text-base font-semibold mb-2 text-primary border-b border-border pb-1">
                        {categoryName}
                      </h3>
                      <div className="grid grid-cols-2 lg:grid-cols-4 xl:grid-cols-5 gap-2">
                        {categoryProducts.map((product) => (
                          <Card key={product.id} className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => handleProductClick(product)}>
                            <CardContent className="p-2">
                              <div className="space-y-1">
                                <h4 className="font-medium text-xs leading-tight line-clamp-2">{product.name}</h4>
                                <p className="text-xs text-muted-foreground line-clamp-1">
                                  {product.description}
                                </p>
                                <div className="flex justify-between items-center">
                                  {(() => {
                                    const applied = getAppliedPromotionForProduct(product);
                                    if (applied) {
                                      return (
                                        <div className="flex items-center gap-2">
                                          <span className="font-bold text-primary text-sm">R$ {applied.price.toFixed(2)}</span>
                                          <span className="text-xs line-through text-muted-foreground">R$ {product.price.toFixed(2)}</span>
                                        </div>
                                      );
                                    }
                                    return (
                                      <span className="font-bold text-primary text-sm">R$ {product.price.toFixed(2)}</span>
                                    );
                                  })()}
                                  <Button
                                    size="sm"
                                    onClick={(e) => { e.stopPropagation(); handleProductClick(product); }}
                                    className="h-6 w-6 p-0"
                                  >
                                    <Plus className="h-3 w-3" />
                                  </Button>
                                </div>
                                {(() => {
                                  const applied = getAppliedPromotionForProduct(product);
                                  return applied ? (
                                    <div className="text-[10px] text-green-700 dark:text-green-300">Promoção: {applied.promotionName}</div>
                                  ) : null;
                                })()}
                              </div>
                            </CardContent>
                          </Card>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })()}

          {/* Combos - exibidos por último */}
          {combos && combos.length > 0 && (
            <div className="mt-6">
              <Collapsible open={combosOpen} onOpenChange={setCombosOpen}>
                <CollapsibleTrigger className="w-full">
                  <div className="flex items-center justify-between text-base font-semibold mb-2 text-primary border-b border-border pb-1 hover:opacity-80 transition-opacity cursor-pointer">
                    <span>Combos</span>
                    {combosOpen ? (
                      <ChevronUp className="h-4 w-4" />
                    ) : (
                      <ChevronDown className="h-4 w-4" />
                    )}
                  </div>
                </CollapsibleTrigger>
                <CollapsibleContent>
                  <div className="grid grid-cols-2 lg:grid-cols-4 xl:grid-cols-5 gap-2 mt-2">
                    {combos
                      .filter((c: any) => !searchTerm || c.name.toLowerCase().includes(searchTerm.toLowerCase()))
                      .map((combo: any) => (
                        <Card key={combo.id} className="cursor-pointer hover:shadow-md transition-shadow">
                          <CardContent className="p-2">
                            <div className="space-y-1">
                              <h4 className="font-medium text-xs leading-tight line-clamp-2">{combo.name}</h4>
                              <div className="text-[11px] text-muted-foreground line-clamp-2">
                                {(combo.combo_items?.length || 0)} item(s)
                              </div>
                              <div className="flex justify-between items-center">
                                <span className="font-bold text-primary text-sm">
                                  R$ {Number(combo.price || 0).toFixed(2)}
                                </span>
                                <Button
                                  size="sm"
                                  onClick={() => addComboToCart(combo)}
                                  className="h-6 w-6 p-0">
                                  <Plus className="h-3 w-3" />
                                </Button>
                              </div>
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                  </div>
                </CollapsibleContent>
              </Collapsible>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
