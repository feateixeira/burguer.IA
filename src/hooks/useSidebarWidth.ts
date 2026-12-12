import { SIDEBAR_WIDTH, useSidebarCollapsed } from "@/components/layout/sidebarState";

/** Largura atual da barra lateral em px (256 aberta, 64 recolhida). */
export const useSidebarWidth = () =>
  useSidebarCollapsed() ? SIDEBAR_WIDTH.collapsed : SIDEBAR_WIDTH.expanded;
