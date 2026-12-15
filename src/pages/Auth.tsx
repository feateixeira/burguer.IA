import { useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { BrandMark } from "@/components/Sidebar";
import { PlansDialog } from "@/components/PlansDialog";
import { TrialExpiredModal } from "@/components/TrialExpiredModal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { openSalesWhatsApp } from "@/lib/contact";

const Auth = () => {
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [plansOpen, setPlansOpen] = useState(false);
  const [showTrialExpiredModal, setShowTrialExpiredModal] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    // Check if user is already logged in
    // Adicionar delay para evitar redirecionamento prematuro após logout
    const checkAuth = async () => {
      // Aguardar um pouco para garantir que logout foi processado
      await new Promise(resolve => setTimeout(resolve, 100));
      
      const { data: { session }, error } = await supabase.auth.getSession();
      
      // Verificar se há sessão válida (não apenas se existe, mas se é válida)
      if (session && !error) {
        // Verificar se a sessão não expirou
        const now = Math.floor(Date.now() / 1000);
        if (session.expires_at && session.expires_at > now) {
          navigate("/pdv");
        } else {
          // Sessão expirada, fazer logout silencioso
          await supabase.auth.signOut();
        }
      }
    };
    checkAuth();
  }, [navigate]);
  const handleSignIn = async (formData: FormData) => {
    setLoading(true);
    const email = formData.get("email") as string;
    const password = formData.get("password") as string;

    try {
      const { data: authData, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        // Mensagens mais amigáveis para diferentes tipos de erro
        // PRIMEIRO verificar se é erro de captcha
        if (error.message?.toLowerCase().includes('captcha') || 
            error.message?.toLowerCase().includes('verification process failed')) {
          throw new Error(
            '⚠️ Verificação de segurança falhou.\n\n' +
            'Isso pode acontecer quando há muitas tentativas de login.\n\n' +
            '💡 Soluções:\n' +
            '1. Aguarde alguns minutos e tente novamente\n' +
            '2. Limpe o cache do navegador\n' +
            '3. Tente em uma aba anônima\n' +
            '4. Verifique as configurações de segurança no Supabase Dashboard'
          );
        }
        
        // DEPOIS verificar se é erro de credenciais (mais comum)
        if (error.message?.includes('Invalid login credentials') || 
            error.message?.includes('Invalid credentials') ||
            error.message?.includes('Email not confirmed') ||
            (error.status === 400 && error.message?.toLowerCase().includes('invalid'))) {
          throw new Error('Email ou senha incorretos. Verifique suas credenciais e tente novamente.');
        }
        
        // DEPOIS verificar se é erro de API Key (menos comum, apenas se não for erro de credenciais)
        if (error.message?.includes('Invalid API key') || 
            (error.status === 401 && error.message?.includes('API') && !error.message?.includes('credentials')) ||
            (error.name === 'AuthApiError' && error.message?.includes('API key'))) {
            throw new Error(
            '❌ Erro de configuração: API Key inválida ou não configurada.\n\n' +
            '📝 Como corrigir:\n' +
            '1. Verifique se o arquivo .env existe na raiz do projeto\n' +
            '2. Confirme que VITE_SUPABASE_ANON_KEY está configurada\n' +
            '3. Use a chave "anon public" (NÃO a "service_role")\n' +
            '4. Reinicie o servidor após alterar o .env\n\n' +
            '💡 Obtenha a chave em: Supabase Dashboard → Settings → API → anon public'
          );
        } else if (error.message?.includes('Email not confirmed')) {
          throw new Error('Por favor, confirme seu email antes de fazer login.');
        } else {
          throw error;
        }
      }

      if (!authData.session || !authData.user) {
        throw new Error('Erro ao criar sessão');
      }

      // Check user status first
      const { data: profile } = await supabase
        .from('profiles')
        .select('is_admin, status, subscription_type, trial_end_date')
        .eq('user_id', authData.user.id)
        .single();

      // Block cancelled users
      if (profile?.status === 'cancelled') {
        await supabase.auth.signOut();
        toast.error('Acesso negado. Sua conta foi cancelada.');
        return;
      }

      // Verificar se trial expirou PRIMEIRO (antes de verificar bloqueio manual)
      // Se for trial expirado, BLOQUEAR login e mostrar modal na página de autenticação
      if (profile && !profile.is_admin && profile.subscription_type === 'trial' && profile.trial_end_date) {
        const trialEnd = new Date(profile.trial_end_date);
        const now = new Date();
        
        // Normalizar datas para comparar apenas dias
        const trialEndDateOnly = new Date(trialEnd.getFullYear(), trialEnd.getMonth(), trialEnd.getDate());
        const nowDateOnly = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        
        if (nowDateOnly > trialEndDateOnly) {
          // Trial expirado - bloquear se ainda não estiver bloqueado
          if (profile.status === 'active') {
            await supabase
              .from('profiles')
              .update({ status: 'blocked' })
              .eq('user_id', authData.user.id);
          }
          
          // Fazer logout e mostrar modal na página de autenticação
          await supabase.auth.signOut();
          setShowTrialExpiredModal(true);
          setLoading(false);
          return;
        }
      }

      // Block blocked users (apenas se NÃO for trial expirado)
      // Se for trial expirado, já foi tratado acima
      if (profile?.status === 'blocked' && profile?.subscription_type !== 'trial') {
        await supabase.auth.signOut();
        toast.error('Acesso negado. Sua conta está bloqueada.');
        return;
      }

      // Criar/invalidar sessão (garantir apenas 1 dispositivo ativo)
      try {
        const deviceInfo = `${navigator.userAgent} - ${navigator.platform}`;
        const expiresAt = authData.session.expires_at 
          ? new Date(authData.session.expires_at * 1000).toISOString()
          : null;

        const { data: sessionId, error: sessionError } = await supabase.rpc('create_user_session', {
          p_user_id: authData.user.id,
          p_session_token: authData.session.access_token,
          p_refresh_token: authData.session.refresh_token,
          p_device_info: deviceInfo,
          p_ip_address: null,
          p_user_agent: navigator.userAgent,
          p_expires_at: expiresAt
        });

        // Erros de API key ou função não existente não devem bloquear login
        // Continuar silenciosamente
      } catch (sessionError: any) {
        // NUNCA bloquear login por erro na criação de sessão
        // Continuar silenciosamente
      }

      if (profile?.is_admin) {
        navigate("/admin");
      } else {
        navigate("/pdv");
      }
    } catch (error: any) {
      toast.error(error.message);
    } finally {
      setLoading(false);
    }
  };
  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!loading) handleSignIn(new FormData(event.currentTarget));
  };

  return (
    <div className="grid min-h-[100dvh] lg:grid-cols-[1.1fr_1fr]">
      {/* Painel da marca: o hambúrguer do logo em tamanho de cartaz */}
      <aside className="relative hidden overflow-hidden bg-sidebar p-12 text-sidebar-accent-foreground lg:flex lg:flex-col">
        <div className="flex items-center gap-3">
          <BrandMark />
          <span className="font-display text-xl font-semibold">burguer.IA</span>
        </div>
        <h2 className="mt-auto max-w-lg font-display text-5xl font-semibold leading-[1.05] tracking-tight xl:text-6xl">
          Do pedido ao caixa, sem perder o ponto.
        </h2>
        <p className="mt-5 max-w-md text-base leading-relaxed text-sidebar-foreground">
          PDV, pedidos do site, WhatsApp e financeiro da sua hamburgueria no mesmo lugar.
        </p>
        <BrandMark className="pointer-events-none absolute -right-24 -top-16 h-[26rem] w-[26rem] rotate-12" />
      </aside>

      <main className="flex flex-col bg-card px-6 py-8 sm:px-12">
        <div className="flex items-center justify-between lg:justify-end">
          <div className="flex items-center gap-2 lg:hidden">
            <BrandMark />
            <span className="font-display text-lg font-semibold">burguer.IA</span>
          </div>
          <Button variant="ghost" onClick={() => setPlansOpen(true)}>
            Ver planos
          </Button>
        </div>

        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10">
          <h1 className="text-3xl font-semibold tracking-tight">Entrar</h1>
          <p className="mt-2 text-sm text-muted-foreground">Use o email e a senha do seu estabelecimento.</p>

          <form onSubmit={onSubmit} className="mt-8 space-y-5">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input id="email" name="email" type="email" autoComplete="email" required autoFocus className="h-12" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Senha</Label>
              <div className="relative">
                <Input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  className="h-12 pr-12"
                />
                <button
                  type="button"
                  aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                  onClick={() => setShowPassword((value) => !value)}
                  className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-lg text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
            </div>
            <Button type="submit" size="lg" className="w-full" disabled={loading}>
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {loading ? "Entrando..." : "Entrar"}
            </Button>
          </form>

          <p className="mt-8 text-sm text-muted-foreground">
            Ainda não é cliente ou esqueceu a senha?{" "}
            <button
              type="button"
              onClick={() => openSalesWhatsApp("Olá! Preciso de ajuda com o burguer.IA.")}
              className="font-medium text-primary underline-offset-4 hover:underline"
            >
              Fale com a gente no WhatsApp
            </button>
          </p>
        </div>
      </main>

      <PlansDialog open={plansOpen} onOpenChange={setPlansOpen} />
      <TrialExpiredModal open={showTrialExpiredModal} onOpenChange={setShowTrialExpiredModal} />
    </div>
  );
};

export default Auth;
