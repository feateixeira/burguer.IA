import { useSyncExternalStore } from "react";

/**
 * Estado "barra lateral recolhida", compartilhado entre a Sidebar e o layout
 * das páginas. Fica salvo no navegador e avisa quem usa quando muda.
 */
const STORAGE_KEY = "sidebar_collapsed";
export const SIDEBAR_WIDTH = { expanded: 256, collapsed: 64 } as const;

const listeners = new Set<() => void>();
let collapsed = readStored();

function readStored(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

function emit() {
  listeners.forEach((l) => l());
}

export function setSidebarCollapsed(value: boolean) {
  if (value === collapsed) return;
  collapsed = value;
  try {
    localStorage.setItem(STORAGE_KEY, String(value));
  } catch {
    /* modo privado: só em memória */
  }
  emit();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key !== STORAGE_KEY) return;
    collapsed = readStored();
    emit();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function useSidebarCollapsed(): boolean {
  return useSyncExternalStore(subscribe, () => collapsed, () => false);
}
