import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import {
  Calendar,
  X,
  AlertTriangle,
} from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useTrialCheck } from "@/hooks/useTrialCheck";
import { openSalesWhatsApp } from "@/lib/contact";
import { SectionHeader } from "@/components/layout/PageHeader";
import { Skeleton } from "@/components/ui/skeleton";
import BusinessInsights from "@/components/BusinessInsights";
import { INITIAL_DASHBOARD_DATA, loadDashboardDataFromDb, type DashboardData } from "@/features/dashboard/loadDashboardData";
import { KpiCards } from "@/features/dashboard/KpiCards";
import { SalesCharts } from "@/features/dashboard/SalesCharts";
import { MonthGoals } from "@/features/dashboard/MonthGoals";
import { TopTables } from "@/features/dashboard/TopTables";
import { PeriodFilterDialog } from "@/features/dashboard/PeriodFilterDialog";

const periodLabel = ({ start, end }: { start: string; end: string }) => {
  const day = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString("pt-BR");
  return start === end ? day(start) : `De ${day(start)} a ${day(end)}`;
};

const Dashboard = () => {
  const [establishment, setEstablishment] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [isGoldPlan, setIsGoldPlan] = useState(false);
  const [timeRange, setTimeRange] = useState('mes');
  const [monthlyTotals, setMonthlyTotals] = useState({ revenue: 0, orders: 0 });
  const [activeProductsCount, setActiveProductsCount] = useState(0);
  const [customRange, setCustomRange] = useState<{ start: string; end: string } | null>(null);
  const [filterOpen, setFilterOpen] = useState(false);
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
      <div className="space-y-4" aria-busy="true" aria-label="Carregando">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-40 w-full rounded-2xl" />
        <Skeleton className="h-80 w-full rounded-2xl" />
      </div>
    );
  }

  return (
    <div className="w-full space-y-4">
        <Dialog open={showMasterSetup}>
          <DialogContent>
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
          <div className="flex flex-col gap-3 rounded-2xl bg-highlight/25 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
              <div>
                <p className="font-semibold">
                  {trialStatus.trialDaysLeft === null
                    ? 'Você está no período de teste'
                    : trialStatus.trialDaysLeft === 0
                    ? 'Hoje é o último dia do seu teste'
                    : trialStatus.trialDaysLeft === 1
                    ? 'Falta 1 dia para o teste acabar'
                    : `Faltam ${trialStatus.trialDaysLeft} dias para o teste acabar`}
                </p>
                <p className="text-sm">Contrate um plano para continuar usando o sistema.</p>
              </div>
            </div>
            <Button onClick={() => openSalesWhatsApp('Olá! Gostaria de contratar um plano do burguer.IA.')}>
              Contratar plano
            </Button>
          </div>
        )}

        <SectionHeader
          title="Visão geral"
          description={customRange ? periodLabel(customRange) : "Como a loja está indo"}
          actions={
            <>
              <Tabs
                value={timeRange}
                onValueChange={(value) => {
                  setCustomRange(null);
                  setTimeRange(value);
                }}
              >
                <TabsList>
                  <TabsTrigger value="hoje">Hoje</TabsTrigger>
                  <TabsTrigger value="semana">7 dias</TabsTrigger>
                  <TabsTrigger value="mes">Mês</TabsTrigger>
                </TabsList>
              </Tabs>
              <Button variant={customRange ? "default" : "outline"} onClick={() => setFilterOpen(true)}>
                <Calendar className="mr-2 h-4 w-4" />
                Período
              </Button>
              {customRange && (
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Limpar período"
                  onClick={() => {
                    setCustomRange(null);
                    setTimeRange('mes');
                  }}
                >
                  <X className="h-4 w-4" />
                </Button>
              )}
            </>
          }
        />

        <PeriodFilterDialog
          open={filterOpen}
          onOpenChange={setFilterOpen}
          initial={customRange}
          onApply={(range) => {
            setCustomRange(range);
            setTimeRange('custom');
          }}
        />

        {/* KPI Cards */}
        <KpiCards
          dashboardData={dashboardData}
          establishment={establishment}
          timeRange={timeRange}
          activeProductsCount={activeProductsCount}
        />

        {/* Business Insights for Gold Plan */}
        {isGoldPlan && (
          <BusinessInsights tenantId={establishment?.id || null} />
        )}

        <SalesCharts dashboardData={dashboardData} monthlyGoal={Number(establishment?.monthly_goal) || 0} />

        <MonthGoals
          establishment={establishment}
          monthlyTotals={monthlyTotals}
          newCustomers={dashboardData.totalCustomers}
        />

        <TopTables dashboardData={dashboardData} />
    </div>
  );
};

export default Dashboard;
