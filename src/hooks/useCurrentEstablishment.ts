import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface CurrentEstablishment {
  id: string;
  name: string;
  pix_key: string | null;
  pix_key_value: string | null;
}

/** Estabelecimento do usuário logado (perfil → estabelecimento), com cache compartilhado. */
export function useCurrentEstablishment() {
  return useQuery({
    queryKey: ["current-establishment"],
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<CurrentEstablishment | null> => {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) return null;
      const { data: profile } = await supabase
        .from("profiles")
        .select("establishment_id")
        .eq("user_id", session.user.id)
        .maybeSingle();
      if (!profile?.establishment_id) return null;
      const { data } = await supabase
        .from("establishments")
        .select("*")
        .eq("id", profile.establishment_id)
        .maybeSingle();
      if (!data) return null;
      const row = data as Record<string, unknown>;
      return {
        id: String(row.id),
        name: String(row.name ?? ""),
        pix_key: (row.pix_key as string | null) ?? null,
        pix_key_value: (row.pix_key_value as string | null) ?? null,
      };
    },
  });
}
