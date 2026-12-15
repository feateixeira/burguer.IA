import { useEffect, useState, type ComponentType, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  Brain, ChevronDown, CreditCard, FolderOpen, Landmark, LogOut, Menu, MessageCircle,
  PanelLeftClose, PanelLeftOpen, Receipt, Settings, ShoppingBag, Smartphone, UserRoundCog, UtensilsCrossed, X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { logout } from "@/lib/logout";
import { isSystemAdmin } from "@/lib/tenant";
import { supabase } from "@/integrations/supabase/client";
import { ROLE_LABEL, useTeamUser, type TeamRole } from "@/components/TeamUserProvider";
import { useTrialCheck } from "@/hooks/useTrialCheck";
import { usePlanAccess } from "@/hooks/usePlanAccess";
import { WhatsStatusDot } from "@/components/whatsapp/WhatsStatusDot";
import { setSidebarCollapsed, useSidebarCollapsed } from "@/components/layout/sidebarState";

interface NavChild {
  name: string;
  href: string;
  roles?: TeamRole[];
}

interface NavItem {
  name: string;
  href: string;
  icon: ComponentType<{ className?: string }>;
  roles: TeamRole[];
  children?: NavChild[];
  /** Marca extra no item (ex.: status do WhatsApp). */
  badge?: ReactNode;
}

const MANAGERS: TeamRole[] = ["master", "admin"];
const COUNTER: TeamRole[] = ["master", "admin", "atendente"];

const PLAN_LABEL: Record<string, string> = { gold: "Plano Standard", platinum: "Plano Gold", premium: "Plano Premium" };

const SALES: NavItem[] = [
  { name: "PDV", href: "/pdv", icon: Receipt, roles: COUNTER },
  { name: "Pedidos", href: "/orders", icon: ShoppingBag, roles: [...COUNTER, "cozinha"] },
  { name: "Vendas fiado", href: "/credit-sales", icon: CreditCard, roles: COUNTER },
];

const REGISTERS: NavItem = {
  name: "Cadastros",
  href: "/cadastros",
  icon: FolderOpen,
  roles: COUNTER,
  children: [
    { name: "Produtos", href: "/cadastros/products" },
    { name: "Clientes", href: "/cadastros/customers" },
    { name: "Promoções", href: "/cadastros/promotions" },
    { name: "Fornecedores", href: "/cadastros/suppliers" },
  ],
};

const FINANCE: NavItem = {
  name: "Financeiro",
  href: "/finance",
  icon: Landmark,
  roles: COUNTER,
  children: [
    { name: "Dashboard", href: "/finance/dashboard", roles: MANAGERS },
    { name: "Caixa", href: "/finance/cash" },
    { name: "Relatórios", href: "/finance/reports", roles: MANAGERS },
    { name: "Contas", href: "/finance/accounts", roles: MANAGERS },
    { name: "Custos", href: "/finance/costs", roles: MANAGERS },
    { name: "Conferência de caixa", href: "/finance/cash-review", roles: MANAGERS },
  ],
};

const MENU_ONLINE: NavItem = { name: "Cardápio online", href: "/menu", icon: UtensilsCrossed, roles: MANAGERS };
const ASSISTANT: NavItem = { name: "Assistente IA", href: "/gold/assistant", icon: Brain, roles: MANAGERS };
const WHATSAPP: NavItem = {
  name: "WhatsApp",
  href: "/gold/whatsapp",
  icon: MessageCircle,
  roles: MANAGERS,
  badge: <WhatsStatusDot className="ring-sidebar" />,
};
const APPS: NavItem = { name: "Apps", href: "/apps", icon: Smartphone, roles: MANAGERS };
const SETTINGS: NavItem = { name: "Configurações", href: "/settings", icon: Settings, roles: MANAGERS };

const isInside = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);

const rowClass = (active: boolean, collapsed: boolean) =>
  cn(
    "flex h-10 w-full items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-highlight",
    active
      ? "bg-highlight text-highlight-foreground"
      : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
    collapsed && "lg:justify-center lg:px-0",
  );

interface NavRowProps {
  item: NavItem;
  role: TeamRole;
  pathname: string;
  collapsed: boolean;
  onNavigate: () => void;
}

/** Item do menu. Com filhos, abre a lista; com a barra recolhida, vai direto ao primeiro. */
function NavRow({ item, role, pathname, collapsed, onNavigate }: NavRowProps) {
  const active = isInside(pathname, item.href);
  const [open, setOpen] = useState(active);
  useEffect(() => {
    if (active) setOpen(true);
  }, [active]);

  const Icon = item.icon;
  const children = item.children?.filter((child) => !child.roles || child.roles.includes(role)) ?? [];
  const hideWhenCollapsed = collapsed && "lg:hidden";

  if (children.length < 2 || collapsed) {
    return (
      <Link
        to={children[0]?.href ?? item.href}
        onClick={onNavigate}
        title={collapsed ? item.name : undefined}
        aria-current={active ? "page" : undefined}
        className={cn(rowClass(active, collapsed), "relative")}
      >
        <Icon className="h-5 w-5 shrink-0" />
        <span className={cn("truncate", hideWhenCollapsed)}>{item.name}</span>
        {item.badge && <span className={cn("ml-auto", collapsed && "lg:absolute lg:right-2 lg:top-1")}>{item.badge}</span>}
      </Link>
    );
  }

  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className={cn(rowClass(false, false), active && "text-sidebar-accent-foreground")}
      >
        <Icon className={cn("h-5 w-5 shrink-0", active && "text-highlight")} />
        <span className="truncate">{item.name}</span>
        <ChevronDown className={cn("ml-auto h-4 w-4 opacity-60 transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <ul className="my-1 ml-[1.35rem] space-y-0.5 border-l border-sidebar-border pl-3">
          {children.map((child) => {
            const childActive = isInside(pathname, child.href);
            return (
              <li key={child.href}>
                <Link
                  to={child.href}
                  onClick={onNavigate}
                  aria-current={childActive ? "page" : undefined}
                  className={cn(
                    "flex h-9 items-center rounded-lg px-3 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-highlight",
                    childActive
                      ? "bg-highlight font-medium text-highlight-foreground"
                      : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                  )}
                >
                  {child.name}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function useAccountInfo() {
  const [info, setInfo] = useState({ name: "burguer.IA", email: "" });
  useEffect(() => {
    let alive = true;
    (async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session || !alive) return;
      const email = session.user.email ?? "";
      setInfo((prev) => ({ ...prev, email }));
      const { data: profile } = await supabase
        .from("profiles")
        .select("establishment_id")
        .eq("user_id", session.user.id)
        .maybeSingle();
      if (!profile?.establishment_id) return;
      const { data: establishment } = await supabase
        .from("establishments")
        .select("name")
        .eq("id", profile.establishment_id)
        .maybeSingle();
      if (alive && establishment?.name) setInfo({ name: establishment.name, email });
    })().catch((error) => console.error("Erro ao carregar dados da conta:", error));
    return () => {
      alive = false;
    };
  }, []);
  return info;
}

const trialText = (days: number | null) => {
  if (days === null) return "Período de teste";
  if (days === 0) return "Último dia de teste";
  return `${days} ${days === 1 ? "dia" : "dias"} de teste`;
};

/** Marca: um hambúrguer feito de três faixas, nas cores do sistema. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn("h-8 w-8 shrink-0", className)} aria-hidden="true">
      <path d="M4 14C4 8 9 5 16 5s12 3 12 9z" className="fill-highlight" />
      <rect x="3" y="16" width="26" height="4" rx="2" fill="#4FBF8B" />
      <path d="M4 22h24v1a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z" className="fill-highlight" />
    </svg>
  );
}

const Sidebar = () => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const collapsed = useSidebarCollapsed();
  const { pathname } = useLocation();
  const { teamUser, resetTeamUser } = useTeamUser();
  const { trialStatus } = useTrialCheck();
  const plan = usePlanAccess();
  const { name, email } = useAccountInfo();

  const role = teamUser?.role;
  const groups: { label: string; items: NavItem[] }[] = [
    { label: "Vendas", items: SALES },
    { label: "Gestão", items: [REGISTERS, FINANCE, ...(isSystemAdmin(email) ? [] : [MENU_ONLINE])] },
    {
      label: "Canais",
      items: [...(plan.hasWhatsAppAccess ? [WHATSAPP] : []), ...(plan.hasAIAccess ? [ASSISTANT] : []), APPS],
    },
  ];
  const visible = (items: NavItem[]) => (role ? items.filter((item) => item.roles.includes(role)) : []);
  const closeMobile = () => setMobileOpen(false);
  const hideWhenCollapsed = collapsed && "lg:hidden";
  const isTrial = trialStatus.subscriptionType === "trial";
  const planText = isTrial ? trialText(trialStatus.trialDaysLeft) : (plan.planType && PLAN_LABEL[plan.planType]) || "";

  return (
    <>
      {/* Barra do topo no celular */}
      <header className="fixed inset-x-0 top-0 z-30 flex h-14 items-center gap-3 bg-sidebar px-2 text-sidebar-accent-foreground lg:hidden">
        <button
          type="button"
          aria-label="Abrir menu"
          aria-expanded={mobileOpen}
          onClick={() => setMobileOpen(true)}
          className="flex h-11 w-11 items-center justify-center rounded-lg hover:bg-sidebar-accent"
        >
          <Menu className="h-5 w-5" />
        </button>
        <BrandMark className="h-6 w-6" />
        <span className="truncate font-display font-semibold">{name}</span>
      </header>

      {mobileOpen && <div className="fixed inset-0 z-40 bg-sidebar/60 backdrop-blur-[2px] lg:hidden" onClick={closeMobile} />}

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex w-72 flex-col bg-sidebar text-sidebar-foreground transition-[width,transform] duration-300 ease-in-out",
          collapsed ? "lg:w-16" : "lg:w-64",
          mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0",
        )}
      >
        <div className={cn("flex h-16 shrink-0 items-center gap-3 px-4", collapsed && "lg:justify-center lg:px-0")}>
          <BrandMark className={cn(hideWhenCollapsed)} />
          <div className={cn("min-w-0 flex-1", hideWhenCollapsed)}>
            <p className="truncate font-display text-base font-semibold leading-tight text-sidebar-accent-foreground" title={name}>
              {name}
            </p>
            {planText && (
              <p className={cn("truncate text-xs", isTrial ? "text-highlight" : "text-sidebar-foreground/80")}>{planText}</p>
            )}
          </div>
          <button
            type="button"
            aria-label={collapsed ? "Expandir menu" : "Recolher menu"}
            title={collapsed ? "Expandir menu" : "Recolher menu"}
            onClick={() => setSidebarCollapsed(!collapsed)}
            className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-lg hover:bg-sidebar-accent hover:text-sidebar-accent-foreground lg:flex"
          >
            {collapsed ? <PanelLeftOpen className="h-5 w-5" /> : <PanelLeftClose className="h-5 w-5" />}
          </button>
          <button
            type="button"
            aria-label="Fechar menu"
            onClick={closeMobile}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg hover:bg-sidebar-accent lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-3 [scrollbar-color:hsl(var(--sidebar-border))_transparent] [scrollbar-width:thin]">
          {role &&
            groups.map(({ label, items }) => {
              const shown = visible(items);
              if (!shown.length) return null;
              return (
                <div key={label} className="space-y-0.5">
                  <p className={cn("px-3 pb-1 text-xs text-sidebar-foreground/70", hideWhenCollapsed)}>{label}</p>
                  {shown.map((item) => (
                    <NavRow key={item.href} item={item} role={role} pathname={pathname} collapsed={collapsed} onNavigate={closeMobile} />
                  ))}
                </div>
              );
            })}
        </nav>

        <div className="shrink-0 space-y-0.5 border-t border-sidebar-border p-3">
          {role &&
            visible([SETTINGS]).map((item) => (
              <NavRow key={item.href} item={item} role={role} pathname={pathname} collapsed={collapsed} onNavigate={closeMobile} />
            ))}
          {teamUser && (
            <button
              type="button"
              onClick={() => {
                closeMobile();
                resetTeamUser();
              }}
              title="Trocar usuário"
              className={cn(rowClass(false, collapsed), "h-12")}
            >
              <UserRoundCog className="h-5 w-5 shrink-0" />
              <span className={cn("min-w-0 text-left", hideWhenCollapsed)}>
                <span className="block truncate leading-tight text-sidebar-accent-foreground">{teamUser.name}</span>
                <span className="block truncate text-xs font-normal">{ROLE_LABEL[teamUser.role]} · trocar usuário</span>
              </span>
            </button>
          )}
          <button type="button" onClick={logout} title="Sair da conta" className={rowClass(false, collapsed)}>
            <LogOut className="h-5 w-5 shrink-0" />
            <span className={cn(hideWhenCollapsed)}>Sair</span>
          </button>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
