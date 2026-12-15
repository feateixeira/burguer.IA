import { useEffect, useRef, type ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { toast } from "sonner";
import { useTeamUser } from "@/components/TeamUserProvider";
import { canAccess, fallbackPath } from "@/lib/access";

/** Impede que o usuário escolhido abra uma tela que o papel dele não permite, mesmo digitando o endereço. */
export function AccessGuard({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const { teamUser } = useTeamUser();
  const previousUserId = useRef<string>();

  const userId = teamUser?.id;
  const denied = !!teamUser && !canAccess(teamUser.role, pathname);

  useEffect(() => {
    // Ao entrar ou trocar de usuário só redireciona; o aviso é para quem tentou abrir a tela
    if (denied && previousUserId.current === userId) {
      toast.error("Seu usuário não tem acesso a essa tela.", { id: "access-denied" });
    }
    previousUserId.current = userId;
  }, [denied, pathname, userId]);

  if (denied) return <Navigate to={fallbackPath(teamUser.role, pathname)} replace />;
  return <>{children}</>;
}
