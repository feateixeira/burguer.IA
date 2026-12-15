import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

function clearLocalSession() {
  try {
    const projectRef = import.meta.env.VITE_SUPABASE_URL?.split("//")[1]?.split(".")[0];
    localStorage.removeItem(`sb-${projectRef}-auth-token`);
    sessionStorage.clear();
  } catch {
    /* navegador sem storage */
  }
}

/** Sai da conta: invalida a sessão no banco, limpa o navegador e volta ao login. */
export async function logout() {
  try {
    const { data: { session } } = await supabase.auth.getSession();
    if (session?.user?.id && session.refresh_token) {
      try {
        await supabase.rpc("invalidate_user_session", {
          p_user_id: session.user.id,
          p_refresh_token: session.refresh_token,
        });
      } catch {
        /* não impede a saída */
      }
    }
    const { error } = await supabase.auth.signOut();
    if (error && !error.message?.includes("Auth session missing")) throw error;
  } catch (error) {
    console.error("Erro ao sair:", error);
  }
  clearLocalSession();
  toast.success("Você saiu da conta");
  setTimeout(() => window.location.replace("/"), 400);
}
