import { useState, type ReactNode } from "react";
import { Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { formatCurrency } from "@/utils/currency";
import type { AppliedPromotion, Product } from "./types";

interface ProductGridProps {
  searchTerm: string;
  setSearchTerm: (v: string) => void;
  combos: any[];
  handleProductClick: (product: Product) => void | Promise<void>;
  addComboToCart: (combo: any) => void;
  getProductsByCategory: () => Record<string, Product[]>;
  getAppliedPromotionForProduct: (product: Product) => AppliedPromotion | null;
}

const ALL = "Todos";
const COMBOS = "Combos";

interface TileProps {
  name: string;
  detail?: string;
  price: number;
  oldPrice?: number;
  promotion?: string;
  onClick: () => void;
}

/** Bloco de produto: o bloco inteiro é o botão de adicionar. */
function Tile({ name, detail, price, oldPrice, promotion, onClick }: TileProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-h-[6.5rem] flex-col rounded-xl border bg-card p-3 text-left shadow-card transition-[border-color,box-shadow,transform] duration-150 hover:border-primary hover:shadow-raised active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span className="line-clamp-2 text-sm font-medium leading-snug">{name}</span>
      {detail && <span className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">{detail}</span>}
      <span className="mt-auto flex flex-wrap items-baseline gap-x-2 pt-2">
        <span className="font-display text-base font-semibold text-primary">{formatCurrency(price)}</span>
        {oldPrice !== undefined && <span className="text-xs text-muted-foreground line-through">{formatCurrency(oldPrice)}</span>}
      </span>
      {promotion && <span className="mt-1 w-fit max-w-full truncate rounded bg-highlight/35 px-1.5 text-xs">{promotion}</span>}
    </button>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-3 text-lg font-semibold tracking-tight">{title}</h2>
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">{children}</div>
    </section>
  );
}

/** Busca, filtro por categoria, produtos (com promoções) e combos do PDV. */
export function ProductGrid({
  searchTerm,
  setSearchTerm,
  combos,
  handleProductClick,
  addComboToCart,
  getProductsByCategory,
  getAppliedPromotionForProduct,
}: ProductGridProps) {
  const [selected, setSelected] = useState(ALL);

  const categories = Object.entries(getProductsByCategory()).filter(([, products]) => products.length > 0);
  const term = searchTerm.trim().toLowerCase();
  const shownCombos = (combos ?? []).filter((combo: any) => !term || combo.name.toLowerCase().includes(term));
  const filters = [ALL, ...categories.map(([name]) => name), ...(shownCombos.length > 0 ? [COMBOS] : [])];
  // Se a busca esvaziar a categoria escolhida, mostra tudo em vez de uma tela vazia.
  const current = filters.includes(selected) ? selected : ALL;
  const isEmpty = categories.length === 0 && shownCombos.length === 0;

  return (
    <div className="min-w-0 space-y-5">
      <div className="space-y-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
          <Input
            id="pdv-product-search"
            aria-label="Buscar produtos"
            placeholder="Buscar produto"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="h-12 rounded-xl pl-12 pr-12 text-base"
          />
          {searchTerm && (
            <button
              type="button"
              aria-label="Limpar busca"
              onClick={() => setSearchTerm("")}
              className="absolute right-1 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        {filters.length > 2 && (
          <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] lg:flex-wrap lg:overflow-visible" role="group" aria-label="Categorias">
            {filters.map((name) => (
              <button
                key={name}
                type="button"
                aria-pressed={name === current}
                onClick={() => setSelected(name)}
                className={cn(
                  "h-10 shrink-0 rounded-lg border px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  name === current ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:border-primary/40 hover:bg-accent",
                )}
              >
                {name}
              </button>
            ))}
          </div>
        )}
      </div>

      {isEmpty && (
        <p className="rounded-2xl border border-dashed py-16 text-center text-muted-foreground">
          {term ? `Nenhum produto com "${searchTerm}"` : "Nenhum produto cadastrado"}
        </p>
      )}

      {categories
        .filter(([name]) => current === ALL || current === name)
        .map(([name, products]) => (
          <Section key={name} title={name}>
            {products.map((product) => {
              const promotion = getAppliedPromotionForProduct(product);
              return (
                <Tile
                  key={product.id}
                  name={product.name}
                  detail={product.description}
                  price={promotion ? promotion.price : product.price}
                  oldPrice={promotion ? product.price : undefined}
                  promotion={promotion?.promotionName}
                  onClick={() => handleProductClick(product)}
                />
              );
            })}
          </Section>
        ))}

      {shownCombos.length > 0 && (current === ALL || current === COMBOS) && (
        <Section title={COMBOS}>
          {shownCombos.map((combo: any) => (
            <Tile
              key={combo.id}
              name={combo.name}
              detail={`${combo.combo_items?.length || 0} ${combo.combo_items?.length === 1 ? "item" : "itens"}`}
              price={Number(combo.price || 0)}
              onClick={() => addComboToCart(combo)}
            />
          ))}
        </Section>
      )}
    </div>
  );
}
