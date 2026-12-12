import { useState, useEffect } from "react";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Settings as SettingsIcon, Building, Shield, Printer, CreditCard, Key, Users, Truck, Clock, Wallet } from "lucide-react";
import { useConfirm } from "@/hooks/useConfirm";
import Sidebar from "@/components/Sidebar";
import { PrintersManager } from "@/components/printers/PrintersManager";
import { PrinterRouting } from "@/components/printers/PrinterRouting";
import { PixConfig } from "@/components/PixConfig";
import { DeliveryBoysManager } from "@/components/delivery/DeliveryBoysManager";
import { useTeamUser } from "@/components/TeamUserProvider";
import { useSidebarWidth } from "@/hooks/useSidebarWidth";
import { BusinessHoursConfig } from "@/components/BusinessHoursConfig";
import { PaymentManager } from "@/components/PaymentManager";
import { useSearchParams } from "react-router-dom";
import { cn } from "@/lib/utils";
import { isNaBrasaName, isSystemAdmin } from "@/lib/tenant";
import type { Establishment, Profile, TeamRole } from "@/features/settings/types";
import { TeamTab } from "@/features/settings/TeamTab";
import { EstablishmentTab } from "@/features/settings/EstablishmentTab";
import { ApiTab } from "@/features/settings/ApiTab";
import { SecurityTab } from "@/features/settings/SecurityTab";
import { ForceMasterDialog } from "@/features/settings/ForceMasterDialog";


const Settings = () => {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [establishment, setEstablishment] = useState<Establishment | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showApiKey, setShowApiKey] = useState(false);
  const [generatingApiKey, setGeneratingApiKey] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [userRole, setUserRole] = useState<TeamRole | null>(null);
  const [team, setTeam] = useState<any[]>([]);
  const [teamLoading, setTeamLoading] = useState(false);
  const [memberName, setMemberName] = useState('');
  const [memberRole, setMemberRole] = useState<TeamRole>('admin');
  const [memberPin, setMemberPin] = useState('');
  const [forceMasterDialog, setForceMasterDialog] = useState(false);
  const confirmDialog = useConfirm();
  const [showMemberForm, setShowMemberForm] = useState(false);
  const [memberFormStep, setMemberFormStep] = useState(0); // etapas: 0-início, 1-nome, 2-função, 3-pin
  const { setTeamUser } = useTeamUser();
  const sidebarWidth = useSidebarWidth();
  const [isDesktop, setIsDesktop] = useState(false);
  const [isNaBrasa, setIsNaBrasa] = useState(false);
  const [searchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState(searchParams.get('tab') || 'establishment');
  
  useEffect(() => {
    const tab = searchParams.get('tab');
    if (tab) {
      setActiveTab(tab);
    }
  }, [searchParams]);

  useEffect(() => {
    const checkDesktop = () => setIsDesktop(window.innerWidth >= 1024);
    checkDesktop();
    window.addEventListener('resize', checkDesktop);
    return () => window.removeEventListener('resize', checkDesktop);
  }, []);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;

      // Verifica se é admin do sistema
      const userIsSystemAdmin = isSystemAdmin(session.user.email);

      // Load user profile
      const { data: profileData } = await supabase
        .from("profiles")
        .select("*")
        .eq("user_id", session.user.id)
        .single();

      if (profileData) {
        setProfile(profileData);

        // Load establishment data
        const { data: establishmentData } = await supabase
          .from("establishments")
          .select("*")
          .eq("id", profileData.establishment_id)
          .single();

        if (establishmentData) {
          setEstablishment(establishmentData);
          
          // Verifica se é Na Brasa (somente se não for admin do sistema)
          if (!userIsSystemAdmin) {
            const establishmentName = establishmentData.name?.toLowerCase() || '';
            const isNaBrasaUser = isNaBrasaName(establishmentName);
            setIsNaBrasa(isNaBrasaUser);
          } else {
            setIsNaBrasa(false);
          }
          
          // Carrega papel do usuário atual e equipe
          await loadUserRoleAndTeam(profileData.user_id, establishmentData.id);
          // Verifica se já existe Master
          await checkMaster(establishmentData.id);
        }
      }
    } catch (error) {
      console.error("Error loading data:", error);
      toast.error("Erro ao carregar configurações");
    } finally {
      setLoading(false);
    }
  };

  const loadUserRoleAndTeam = async (userId: string, establishmentId: string) => {
    try {
      // Papel do usuário (se cadastrado como membro)
      const { data: myRole } = await supabase
        .from('team_members')
        .select('role')
        .eq('establishment_id', establishmentId)
        .eq('user_id', userId)
        .maybeSingle();
      setUserRole((myRole?.role as any) || null);

      // Lista da equipe (somente se master/admin)
      if (myRole?.role === 'master' || myRole?.role === 'admin') {
        setTeamLoading(true);
        const { data: members } = await supabase
          .from('team_members')
          .select('id, name, role, active, created_at')
          .eq('establishment_id', establishmentId)
          .order('role', { ascending: true });
        setTeam(members || []);
      } else {
        setTeam([]);
      }
    } catch (e) {
      console.error('loadUserRoleAndTeam error', e);
    } finally {
      setTeamLoading(false);
    }
  };

  const checkMaster = async (establishmentId: string) => {
    try {
      const { data, error } = await supabase
        .from('team_members')
        .select('id')
        .eq('establishment_id', establishmentId)
        .eq('role', 'master')
        .limit(1);
      if (error) throw error;
      setForceMasterDialog(!data || data.length === 0);
    } catch (e) {
      console.error('checkMaster error', e);
    }
  };

  const createMember = async () => {
    if (!establishment) return;
    // Somente Master/Admin podem cadastrar novos usuários
    if (!(userRole === 'master' || userRole === 'admin')) {
      toast.error('Apenas Master ou Admin podem cadastrar membros');
      return;
    }
    // Apenas Master pode criar outro Master (o select padrão não oferece master, exceto no fluxo forçado)
    if (memberRole === 'master' && userRole !== 'master') {
      toast.error('Apenas o Master pode criar outro Master');
      return;
    }
    if (!memberName.trim()) return toast.error('Informe o nome');
    if ((memberRole === 'admin' || memberRole === 'master') && (!/^\d{4}$/.test(memberPin))) return toast.error('PIN de 4 dígitos obrigatório para Master/Admin');
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const payload: any = {
        establishment_id: establishment.id,
        name: memberName.trim(),
        role: memberRole,
        active: true,
      };
      if (memberRole === 'admin' || memberRole === 'master') payload.pin = memberPin;
      if (memberRole === 'master' && session?.user?.id) payload.user_id = session.user.id;
      const { data: created, error } = await supabase.from('team_members').insert([payload]).select('*').single();
      if (error) throw error;
      toast.success('Membro criado');
      const shouldUpdateMyRole = memberRole === 'master' && profile?.user_id && session?.user?.id === profile.user_id;
      if (created && memberRole === 'master' && shouldUpdateMyRole) {
        setTeamUser({ id: created.id, name: created.name, role: created.role, active: created.active, user_id: created.user_id });
        setForceMasterDialog(false);
        // Só aqui atualiza papel do logado
        await loadUserRoleAndTeam(profile!.id, establishment.id);
      } else {
        // Só recarrega lista, NÃO atualiza userRole do logado (mantém master/admin visualizando a aba!)
        const { data: members } = await supabase
          .from('team_members')
          .select('id, name, role, active, created_at')
          .eq('establishment_id', establishment.id)
          .order('role', { ascending: true });
        setTeam(members || []);
      }
      setMemberName('');
      setMemberPin('');
    } catch (e) {
      console.error(e);
      toast.error('Erro ao criar membro');
    }
  };

  const removeTeamMember = async (memberId: string) => {
    const ok = await confirmDialog({ title: 'Remover membro', description: 'Tem certeza que deseja remover este membro da equipe?' });
    if (!ok) {
      return;
    }
    try {
      const { error } = await supabase
        .from('team_members')
        .delete()
        .eq('id', memberId);
      if (error) throw error;
      toast.success('Membro removido com sucesso!');
      loadUserRoleAndTeam(profile!.id, establishment!.id);
    } catch (e) {
      console.error('removeTeamMember error', e);
      toast.error('Erro ao remover membro');
    }
  };

  const handleEstablishmentSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSaving(true);

    const formData = new FormData(e.currentTarget);

    try {
      // Update profile data
      const { error: profileError } = await supabase
        .from("profiles")
        .update({
          full_name: formData.get("user_full_name") as string,
          phone: formData.get("user_phone") as string || null,
        })
        .eq("id", profile!.id);

      if (profileError) throw profileError;

      // Update establishment data
      const settings = {
        ...establishment?.settings,
        enable_notifications: formData.get("enable_notifications") === "on",
        tax_rate: parseFloat(formData.get("tax_rate") as string) || 0,
        delivery_fee: parseFloat(formData.get("delivery_fee") as string) || 0,
        credit_interest_rate_per_day: parseFloat(formData.get("credit_interest_rate_per_day") as string) || 0,
      };

      const daily_goal = parseInt(formData.get("daily_goal") as string) || 0;
      const weekly_goal = parseInt(formData.get("weekly_goal") as string) || 0;
      const monthly_goal = parseInt(formData.get("monthly_goal") as string) || 0;
      const monthly_orders_goal = parseInt(formData.get("monthly_orders_goal") as string) || 0;
      const monthly_customers_goal = parseInt(formData.get("monthly_customers_goal") as string) || 0;

      const establishmentName = formData.get("establishment_name") as string;
      const establishmentEmail = formData.get("establishment_email") as string;
      
      if (!establishmentName || !establishmentEmail) {
        toast.error("Nome e email do estabelecimento são obrigatórios");
        return;
      }

      const { error } = await supabase
        .from("establishments")
        .update({
          name: establishmentName,
          email: establishmentEmail,
          phone: formData.get("phone") as string || null,
          address: formData.get("address") as string || null,
          cnpj: formData.get("cnpj") as string || null,
          settings,
          daily_goal,
          weekly_goal,
          monthly_goal,
          monthly_orders_goal,
          monthly_customers_goal,
        })
        .eq("id", establishment!.id);

      if (error) throw error;
      
      toast.success("Configurações atualizadas com sucesso!");
      loadData();
    } catch (error) {
      console.error("Error updating settings:", error);
      toast.error("Erro ao atualizar configurações");
    } finally {
      setSaving(false);
    }
  };

  const generateApiKey = async () => {
    if (!establishment) return;
    
    setGeneratingApiKey(true);
    try {
      const newApiKey = `bgia_${crypto.randomUUID().replace(/-/g, '')}`;
      
      const { error } = await supabase
        .from("establishments")
        .update({ api_key: newApiKey })
        .eq("id", establishment.id);

      if (error) throw error;
      
      toast.success("API Key gerada com sucesso!");
      loadData();
    } catch (error) {
      console.error("Error generating API key:", error);
      toast.error("Erro ao gerar API Key");
    } finally {
      setGeneratingApiKey(false);
    }
  };

  const copyApiKey = () => {
    if (establishment?.api_key) {
      navigator.clipboard.writeText(establishment.api_key);
      toast.success("API Key copiada!");
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (newPassword !== confirmPassword) {
      toast.error('As senhas não coincidem');
      return;
    }

    if (newPassword.length < 6) {
      toast.error('A nova senha deve ter no mínimo 6 caracteres');
      return;
    }

    setSaving(true);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user.email) {
        toast.error('Usuário não autenticado');
        return;
      }

      // Verify current password by signing in
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: session.user.email,
        password: currentPassword,
      });

      if (signInError) {
        toast.error('Senha atual incorreta');
        setSaving(false);
        return;
      }

      // Update password
      const { error: updateError } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (updateError) throw updateError;

      toast.success('Senha alterada com sucesso!');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (error: any) {
      console.error('Error changing password:', error);
      toast.error('Erro ao alterar senha: ' + error.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary"></div>
          <p className="mt-4 text-muted-foreground">Carregando configurações...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-muted/20">
      <Sidebar />
        
        <main 
          className="transition-all duration-300 ease-in-out"
          style={{
            marginLeft: isDesktop ? `${sidebarWidth}px` : '0px',
            padding: '1.5rem',
            minHeight: '100vh',
            height: '100vh',
            overflowY: 'auto'
          }}
        >
          <div className="w-full">
            {/* Header */}
            <div className="mb-8">
              <div className="flex items-center gap-3 mb-2">
                <div className="p-2 rounded-lg bg-primary/10">
                  <SettingsIcon className="h-6 w-6 text-primary" />
                </div>
                <h1 className="text-3xl font-bold text-foreground">Configurações</h1>
              </div>
              <p className="text-muted-foreground ml-[52px]">
                Gerencie seu perfil, estabelecimento e configurações de segurança
              </p>
            </div>

          <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
            <div className="mb-6 flex gap-2 border-b overflow-x-auto">
              <button
                onClick={() => setActiveTab('establishment')}
                className={cn(
                  "flex items-center gap-2 px-4 py-3 border-b-2 transition-colors whitespace-nowrap",
                  activeTab === 'establishment'
                    ? "border-primary text-primary font-medium"
                    : "border-transparent text-muted-foreground hover:text-foreground hover:border-border"
                )}
              >
                <Building className="h-4 w-4" />
                <span className="hidden lg:inline">Estabelecimento</span>
              </button>
              {/* Aba API apenas para Na Brasa */}
              {isNaBrasa && (
                <button
                  onClick={() => setActiveTab('api')}
                  className={cn(
                    "flex items-center gap-2 px-4 py-3 border-b-2 transition-colors whitespace-nowrap",
                    activeTab === 'api'
                      ? "border-primary text-primary font-medium"
                      : "border-transparent text-muted-foreground hover:text-foreground hover:border-border"
                  )}
                >
                  <Key className="h-4 w-4" />
                  <span className="hidden lg:inline">API</span>
                </button>
              )}
              <button
                onClick={() => setActiveTab('hours')}
                className={cn(
                  "flex items-center gap-2 px-4 py-3 border-b-2 transition-colors whitespace-nowrap",
                  activeTab === 'hours'
                    ? "border-primary text-primary font-medium"
                    : "border-transparent text-muted-foreground hover:text-foreground hover:border-border"
                )}
              >
                <Clock className="h-4 w-4" />
                <span className="hidden lg:inline">Horários</span>
              </button>
              <button
                onClick={() => setActiveTab('printers')}
                className={cn(
                  "flex items-center gap-2 px-4 py-3 border-b-2 transition-colors whitespace-nowrap",
                  activeTab === 'printers'
                    ? "border-primary text-primary font-medium"
                    : "border-transparent text-muted-foreground hover:text-foreground hover:border-border"
                )}
              >
                <Printer className="h-4 w-4" />
                <span className="hidden lg:inline">Impressoras</span>
              </button>
              <button
                onClick={() => setActiveTab('payment')}
                className={cn(
                  "flex items-center gap-2 px-4 py-3 border-b-2 transition-colors whitespace-nowrap",
                  activeTab === 'payment'
                    ? "border-primary text-primary font-medium"
                    : "border-transparent text-muted-foreground hover:text-foreground hover:border-border"
                )}
              >
                <Wallet className="h-4 w-4" />
                <span>Pagamento</span>
              </button>
              <button
                onClick={() => setActiveTab('pix')}
                className={cn(
                  "flex items-center gap-2 px-4 py-3 border-b-2 transition-colors whitespace-nowrap",
                  activeTab === 'pix'
                    ? "border-primary text-primary font-medium"
                    : "border-transparent text-muted-foreground hover:text-foreground hover:border-border"
                )}
              >
                <CreditCard className="h-4 w-4" />
                <span className="hidden lg:inline">PIX</span>
              </button>
              <button
                onClick={() => setActiveTab('delivery')}
                className={cn(
                  "flex items-center gap-2 px-4 py-3 border-b-2 transition-colors whitespace-nowrap",
                  activeTab === 'delivery'
                    ? "border-primary text-primary font-medium"
                    : "border-transparent text-muted-foreground hover:text-foreground hover:border-border"
                )}
              >
                <Truck className="h-4 w-4" />
                <span className="hidden lg:inline">Delivery</span>
              </button>
              {(userRole === 'master' || userRole === 'admin') && (
                <button
                  onClick={() => setActiveTab('team')}
                  className={cn(
                    "flex items-center gap-2 px-4 py-3 border-b-2 transition-colors whitespace-nowrap",
                    activeTab === 'team'
                      ? "border-primary text-primary font-medium"
                      : "border-transparent text-muted-foreground hover:text-foreground hover:border-border"
                  )}
                >
                  <Users className="h-4 w-4" />
                  <span className="hidden lg:inline">Gerenciar Equipe</span>
                </button>
              )}
              <button
                onClick={() => setActiveTab('security')}
                className={cn(
                  "flex items-center gap-2 px-4 py-3 border-b-2 transition-colors whitespace-nowrap",
                  activeTab === 'security'
                    ? "border-primary text-primary font-medium"
                    : "border-transparent text-muted-foreground hover:text-foreground hover:border-border"
                )}
              >
                <Shield className="h-4 w-4" />
                <span className="hidden lg:inline">Segurança</span>
              </button>
            </div>
            {/* Team Management Tab */}
            {(userRole === 'master' || userRole === 'admin') && (
              <TeamTab
                userRole={userRole}
                team={team}
                memberName={memberName}
                setMemberName={setMemberName}
                memberRole={memberRole}
                setMemberRole={setMemberRole}
                memberPin={memberPin}
                setMemberPin={setMemberPin}
                forceMasterDialog={forceMasterDialog}
                showMemberForm={showMemberForm}
                setShowMemberForm={setShowMemberForm} memberFormStep={memberFormStep} setMemberFormStep={setMemberFormStep}
                createMember={createMember}
                removeTeamMember={removeTeamMember}
              />
            )}

            {/* Establishment Tab */}
            <EstablishmentTab
              profile={profile}
              establishment={establishment}
              saving={saving}
              setActiveTab={setActiveTab}
              handleEstablishmentSubmit={handleEstablishmentSubmit}
            />

            {/* API Tab - Apenas para Na Brasa */}
            {isNaBrasa && (
              <ApiTab
                establishment={establishment}
                showApiKey={showApiKey}
                setShowApiKey={setShowApiKey}
                generatingApiKey={generatingApiKey}
                generateApiKey={generateApiKey}
                copyApiKey={copyApiKey}
              />
            )}

            {/* Business Hours Tab */}
            <TabsContent value="hours" className="space-y-6">
              {establishment && (
                <BusinessHoursConfig
                  establishmentId={establishment.id}
                  timezone={establishment.timezone || "America/Sao_Paulo"}
                  allowOrdersWhenClosed={establishment.allow_orders_when_closed || false}
                  showScheduleOnMenu={establishment.show_schedule_on_menu !== false}
                />
              )}
            </TabsContent>

            {/* Printers Tab */}
            <TabsContent value="printers" className="space-y-6">
              {establishment && (
                <>
                  <PrintersManager establishmentId={establishment.id} />
                  <PrinterRouting establishmentId={establishment.id} />
                </>
              )}
            </TabsContent>

            {/* PIX Tab */}
            <TabsContent value="pix">
              {establishment && <PixConfig establishmentId={establishment.id} onSave={loadData} />}
            </TabsContent>

            {/* Payment Tab */}
            <TabsContent value="payment" className="space-y-4">
              {(() => {
                try {
                  return <PaymentManager />;
                } catch (error) {
                  console.error('Error rendering PaymentManager:', error);
                  return <div>Erro ao carregar gerenciador de pagamento. Por favor, recarregue a página.</div>;
                }
              })()}
            </TabsContent>

            {/* Delivery Tab */}
            <TabsContent value="delivery" className="space-y-4">
              {establishment && <DeliveryBoysManager establishmentId={establishment.id} />}
            </TabsContent>

            {/* Security Tab */}
            <SecurityTab
              saving={saving}
              currentPassword={currentPassword}
              setCurrentPassword={setCurrentPassword}
              newPassword={newPassword}
              setNewPassword={setNewPassword}
              confirmPassword={confirmPassword}
              setConfirmPassword={setConfirmPassword}
              handleChangePassword={handleChangePassword}
            />
          </Tabs>

          {/* Diálogo modal global para forçar criação do Master no primeiro acesso */}
          <ForceMasterDialog
            forceMasterDialog={forceMasterDialog}
            memberName={memberName}
            setMemberName={setMemberName}
            setMemberRole={setMemberRole}
            memberPin={memberPin}
            setMemberPin={setMemberPin}
            createMember={createMember}
          />
        </div>
      </main>
    </div>
  );
};

export default Settings;