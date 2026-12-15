import type { CSSProperties, ReactNode } from "react";
import Sidebar from "@/components/Sidebar";
import { useSidebarWidth } from "@/hooks/useSidebarWidth";
import { cn } from "@/lib/utils";

interface AppShellProps {
  children: ReactNode;
  /** Classes extras para a área de conteúdo (ex.: "max-w-5xl"). */
  className?: string;
}

/**
 * Moldura padrão das telas internas: barra lateral + área de conteúdo
 * com o mesmo recuo, largura máxima e espaçamento em todas as páginas.
 * No celular a barra vira um menu que abre pelo topo.
 */
export function AppShell({ children, className }: AppShellProps) {
  const sidebarWidth = useSidebarWidth();
  return (
    <div className="min-h-screen bg-background">
      <Sidebar />
      <main
        className="min-h-screen transition-[margin] duration-300 ease-in-out lg:ml-[var(--sidebar-w)]"
        style={{ "--sidebar-w": `${sidebarWidth}px` } as CSSProperties}
      >
        <div className={cn("mx-auto w-full max-w-[1600px] px-4 pb-10 pt-[4.5rem] lg:px-8 lg:pt-8", className)}>
          {children}
        </div>
      </main>
    </div>
  );
}
