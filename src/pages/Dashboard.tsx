import { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import {
  Calendar,
  LogOut,
  X,
  AlertTriangle,
} from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useTrialCheck } from "@/hooks/useTrialCheck";
import BusinessInsights from "@/components/BusinessInsights";
import { INITIAL_DASHBOARD_DATA, loadDashboardDataFromDb, type DashboardData } from "@/features/dashboard/loadDashboardData";
import { KpiCards } from "@/features/dashboard/KpiCards";
import { SalesCharts } from "@/features/dashboard/SalesCharts";
import { PerformanceMetrics } from "@/features/dashboard/PerformanceMetrics";
import { TopTables } from "@/features/dashboard/TopTables";
import { RecentOrders } from "@/features/dashboard/RecentOrders";
import { QuickActions } from "@/features/dashboard/QuickActions";

const Dashboard = () => {
  const [user, setUser] = useState<any>(null);
  const [establishment, setEstablishment] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [isGoldPlan, setIsGoldPlan] = useState(false);
  const [timeRange, setTimeRange] = useState('mes');
  const [monthlyTotals, setMonthlyTotals] = useState({ revenue: 0, orders: 0 });
  const [activeProductsCount, setActiveProductsCount] = useState(0);
  const [customRange, setCustomRange] = useState<{ start: string; end: string } | null>(null);
  const [dashboardData, setDashboardData] = useState<DashboardData>(INITIAL_DASHBOARD_DATA);
  const navigate = useNavigate();
  const [showMasterSetup, setShowMasterSetup] = useState(false);
  const [masterName, setMasterName] = useState("");
  const [masterPin, setMasterPin] = useState("");
  const { trialStatus } = useTrialCheck();

  useEffect(() => {
    checkAuth();
  }, []);

  useEffect(() => {
    if (establishment) {
      loadDashboardData();
    }
  }, [establishment, timeRange, customRange]);

  // Após carregar estabelecimento, verificar se já existe MASTER
  useEffect(() => {
    const checkMaster = async () => {
      if (!establishment) return;
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) return;
        const { data: profile } = await supabase
          .from('profiles')
          .select('full_name, establishment_id')
          .eq('user_id', session.user.id)
          .maybeSingle();

        const { count } = await supabase
          .from('team_members')
          .select('*', { count: 'exact', head: true })
          .eq('establishment_id', establishment.id)
          .eq('role', 'master');

        if (!count || count === 0) {
          setMasterName(profile?.full_name || 'Master');
          setShowMasterSetup(true);
        }
      } catch (e) {
        console.error('checkMaster', e);
      }
    };
    checkMaster();
  }, [establishment]);

  // Expor função global para o modal do index.html
  useEffect(() => {
    const atualizarDashboard = (startISO: string, endISO?: string) => {
      // Permite filtrar por 1 dia (quando startISO === endISO) ou vários dias
      // Se não forneceu endISO, usa startISO como endISO (filtro de 1 dia)
      const finalEndISO = endISO || startISO;
      setCustomRange({ start: startISO, end: finalEndISO });
      setTimeRange('custom');
    };
    
    // Expor função global
    (window as any).atualizarDashboard = atualizarDashboard;
    (window as any).updateDashboard = atualizarDashboard;
    
    return () => {
      try { 
        delete (window as any).atualizarDashboard;
        delete (window as any).updateDashboard;
      } catch {}
    };
  }, []);

  // Real-time updates for orders
  // OTIMIZAÇÃO: Throttle recarregamento para evitar muitas requisições
  useEffect(() => {
    if (!establishment) return;

    let reloadTimeout: NodeJS.Timeout | null = null;
    const reloadWithThrottle = () => {
      if (reloadTimeout) clearTimeout(reloadTimeout);
      // Aguardar 1 segundo antes de recarregar (debounce/throttle)
      reloadTimeout = setTimeout(() => {
        loadDashboardData();
      }, 1000);
    };

    const channel = supabase
      .channel('dashboard-orders')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'orders',
          filter: `establishment_id=eq.${establishment.id}`
        },
        () => {
          // Reload dashboard data when orders change (com throttle)
          reloadWithThrottle();
        }
      )
      .subscribe();

    return () => {
      if (reloadTimeout) clearTimeout(reloadTimeout);
      supabase.removeChannel(channel);
    };
  }, [establishment]);

  const loadDashboardData = () =>
    loadDashboardDataFromDb(
      { establishment, timeRange, customRange },
      { setCustomRange, setActiveProductsCount, setMonthlyTotals, setDashboardData },
    );

  const checkAuth = async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      
      if (!session) {
        navigate("/auth");
        return;
      }

      // Validação de sessão removida - agora é feita pelo SessionGuard
      // Isso evita validações duplicadas e desconexões indevidas

      setUser(session.user);

      // Get user profile and establishment id
      const { data: profile } = await supabase
        .from('profiles')
        .select('establishment_id, plan_type')
        .eq('user_id', session.user.id)
        .maybeSingle();

      // Check if user has Gold plan
      setIsGoldPlan(profile?.plan_type === 'gold');

      // Verificação de trial agora é feita pelo hook useTrialCheck globalmente
      // Isso garante que o bloqueio aconteça em todas as páginas protegidas

      if (!profile?.establishment_id) {
        // Não redireciona imediatamente - permite que o TeamUserProvider mostre o dialog de criação de master
        // O usuário pode criar o master, que automaticamente criará/vincul fará um estabelecimento
        setLoading(false);
        return;
      }

      const { data: estab } = await supabase
        .from('establishments')
        .select('*')
        .eq('id', profile.establishment_id)
        .maybeSingle();

      if (estab) setEstablishment(estab);
    } catch (error) {
      console.error("Auth error:", error);
      navigate("/auth");
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    navigate("/");
  };

  const submitCreateMaster = async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session || !establishment) return;
      if (!/^\d{4}$/.test(masterPin)) {
        toast.error('PIN deve ter 4 dígitos');
        return;
      }
      const payload = {
        establishment_id: establishment.id,
        user_id: session.user.id,
        name: masterName || 'Master',
        role: 'master',
        pin: masterPin,
        active: true,
      } as any;
      const { error } = await supabase.from('team_members').insert([payload]);
      if (error) throw error;
      toast.success('Usuário master criado');
      setShowMasterSetup(false);
    } catch (e) {
      console.error(e);
      toast.error('Erro ao criar master');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary"></div>
          <p className="mt-4 text-muted-foreground">Carregando...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full space-y-6">
        <Dialog open={showMasterSetup}>
          <DialogContent className="form-dense">
            <DialogHeader>
              <DialogTitle>Configurar usuário Master</DialogTitle>
            </DialogHeader>
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">
                Crie o usuário Master do estabelecimento. Ele terá acesso total.
              </p>
              <div>
                <label className="text-sm">Nome</label>
                <Input value={masterName} onChange={(e) => setMasterName(e.target.value)} placeholder="Nome do Master" />
              </div>
              <div>
                <label className="text-sm">PIN (4 dígitos)</label>
                <Input value={masterPin} onChange={(e) => setMasterPin(e.target.value.replace(/\D/g, '').slice(0,4))} placeholder="0000" maxLength={4} />
              </div>
              <div className="flex justify-end">
                <Button onClick={submitCreateMaster}>Salvar</Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        {/* Trial Alert - Visível no topo */}
        {trialStatus.subscriptionType === 'trial' && (
          <Card className="border-2 border-yellow-500/50 bg-yellow-500/10 mb-4">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <AlertTriangle className="h-5 w-5 text-yellow-600 dark:text-yellow-400" />
                  <div>
                    <p className="font-semibold text-yellow-900 dark:text-yellow-100">
                      {trialStatus.trialDaysLeft === null
                        ? 'Período de Teste Ativo'
                        : trialStatus.trialDaysLeft === 0
                        ? '⚠️ Último dia de teste!'
                        : trialStatus.trialDaysLeft === 1
                        ? `⚠️ Resta apenas ${trialStatus.trialDaysLeft} dia de teste!`
                        : `⚠️ Restam ${trialStatus.trialDaysLeft} dias de teste`}
                    </p>
                    <p className="text-sm text-yellow-800 dark:text-yellow-200 mt-1">
                      {trialStatus.trialDaysLeft === null
                        ? 'Entre em contato para contratar um plano e continuar usando o sistema.'
                        : trialStatus.trialDaysLeft === 0
                        ? 'Seu teste expira hoje! Entre em contato para contratar um plano.'
                        : 'Entre em contato para contratar um plano e continuar usando o sistema após o teste.'}
                    </p>
                  </div>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const whatsappNumber = '5511999999999'; // Substituir pelo número real
                    const message = encodeURIComponent('Olá! Gostaria de contratar um plano.');
                    window.open(`https://wa.me/${whatsappNumber}?text=${message}`, '_blank');
                  }}
                >
                  Contatar
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:justify-between lg:items-center gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Dashboard Executivo</h1>
            <p className="text-muted-foreground">
              {establishment?.name || "Bem-vindo ao burguer.IA"} - Visão completa do negócio
            </p>
            {/* Indicador de período filtrado */}
            {timeRange === 'custom' && customRange && (
              <div className="mt-2 flex items-center gap-2">
                <Badge variant="secondary" className="bg-primary/10 text-primary border-primary/20">
                  <Calendar className="h-3 w-3 mr-1" />
                  {(() => {
                    const startDate = new Date(`${customRange.start}T00:00:00`);
                    const endDate = new Date(`${customRange.end}T23:59:59`);
                    const isSameDay = customRange.start === customRange.end;
                    
                    if (isSameDay) {
                      return `Filtrado: ${startDate.toLocaleDateString('pt-BR')}`;
                    } else {
                      return `Filtrado: ${startDate.toLocaleDateString('pt-BR')} até ${endDate.toLocaleDateString('pt-BR')}`;
                    }
                  })()}
                </Badge>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-6 px-2 text-xs"
                  onClick={() => {
                    setCustomRange(null);
                    setTimeRange('mes');
                  }}
                >
                  <X className="h-3 w-3 mr-1" />
                  Limpar filtro
                </Button>
              </div>
            )}
          </div>
          <div className="flex items-center space-x-2">
            <Tabs value={timeRange} onValueChange={(value) => {
              // Quando muda para outra aba, reseta customRange
              if (value !== 'custom') {
                setCustomRange(null);
              }
              setTimeRange(value);
            }} className="w-auto tabs-compact">
              <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger value="hoje">Hoje</TabsTrigger>
                <TabsTrigger value="semana">Semana</TabsTrigger>
                <TabsTrigger value="mes">Mês</TabsTrigger>
              </TabsList>
            </Tabs>
            <Button 
              id="btn-filtro" 
              variant="outline" 
              size="sm"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                // Tentar abrir modal usando a função global primeiro
                if (typeof (window as any).openFilterModal === 'function') {
                  (window as any).openFilterModal();
                } else {
                  // Fallback: abrir modal diretamente se a função não estiver disponível
                  const modal = document.getElementById('modal-filtro');
                  if (modal) {
                    modal.classList.remove('hidden');
                    modal.style.display = 'flex';
                  }
                }
              }}
            >
              <Calendar className="h-4 w-4 mr-2" />
              Filtrar
            </Button>
            <Button variant="outline" size="sm" onClick={handleSignOut}>
              <LogOut className="h-4 w-4 mr-2" />
              Sair
            </Button>
          </div>
        </div>

        {/* KPI Cards */}
        <KpiCards
          dashboardData={dashboardData}
          establishment={establishment}
          timeRange={timeRange}
          customRange={customRange}
        />

        {/* Business Insights for Gold Plan */}
        {isGoldPlan && (
          <BusinessInsights tenantId={establishment?.id || null} />
        )}

        {/* Charts Section */}
        <SalesCharts
          dashboardData={dashboardData}
        />

        {/* Performance Metrics */}
        <PerformanceMetrics
          dashboardData={dashboardData}
          establishment={establishment}
          monthlyTotals={monthlyTotals}
          activeProductsCount={activeProductsCount}
        />

        {/* Data Tables */}
        <TopTables
          dashboardData={dashboardData}
          navigate={navigate}
        />

        {/* Recent Orders and Quick Actions */}
        <RecentOrders
          dashboardData={dashboardData}
          navigate={navigate}
        />

        {/* Quick Actions */}
        <QuickActions
          navigate={navigate}
        />
    </div>
  );
};

export default Dashboard;