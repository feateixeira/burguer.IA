import type { ComponentType } from "react";
import { Link, useLocation } from "react-router-dom";
import { cn } from "@/lib/utils";

export interface SubNavItem {
  name: string;
  path: string;
  icon?: ComponentType<{ className?: string }>;
}

/** Abas de navegação entre subpáginas (Financeiro, Cadastros). */
export function SubNav({ items, className }: { items: SubNavItem[]; className?: string }) {
  const { pathname } = useLocation();
  return (
    <div className={cn("mb-6", className)}>
    <nav className="flex gap-1 overflow-x-auto pb-1 [scrollbar-width:none]">
      {items.map(({ name, path, icon: Icon }) => {
        const active = pathname === path || pathname.startsWith(path + "/");
        return (
          <Link
            key={path}
            to={path}
            className={cn(
              "flex shrink-0 items-center h-10 gap-2 rounded-lg px-3.5 text-sm font-medium transition-colors",
              active
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
            )}
          >
            {Icon && <Icon className="h-4 w-4" />}
            {name}
          </Link>
        );
      })}
    </nav>
    </div>
  );
}

export interface TabNavItem {
  value: string;
  name: string;
  icon?: ComponentType<{ className?: string }>;
}

/** Mesmas abas do SubNav, mas trocando um estado em vez de rota. */
export function TabNav({
  items,
  value,
  onChange,
  className,
}: {
  items: TabNavItem[];
  value: string;
  onChange: (value: string) => void;
  className?: string;
}) {
  return (
    <div className={cn("mb-6", className)}>
    <nav role="tablist" className="flex gap-1 overflow-x-auto pb-1 [scrollbar-width:none]">
      {items.map(({ value: v, name, icon: Icon }) => {
        const active = v === value;
        return (
          <button
            key={v}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(v)}
            className={cn(
              "flex shrink-0 items-center h-10 gap-2 rounded-lg px-3.5 text-sm font-medium transition-colors",
              active
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
            )}
          >
            {Icon && <Icon className="h-4 w-4" />}
            {name}
          </button>
        );
      })}
    </nav>
    </div>
  );
}
