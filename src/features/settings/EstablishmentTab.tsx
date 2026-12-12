import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { TabsContent } from "@/components/ui/tabs";
import { Save, Building, User, Target, Phone, Mail, MapPin, CreditCard } from "lucide-react";
import type { Establishment, Profile } from "./types";

interface EstablishmentTabProps {
  profile: Profile | null;
  establishment: Establishment | null;
  saving: boolean;
  setActiveTab: (tab: string) => void;
  handleEstablishmentSubmit: (e: React.FormEvent<HTMLFormElement>) => Promise<void>;
}

/** Aba Estabelecimento: perfil, dados da loja, financeiro, metas e notificações. */
export function EstablishmentTab({ profile, establishment, saving, setActiveTab, handleEstablishmentSubmit }: EstablishmentTabProps) {
  return (
    <TabsContent value="establishment" className="space-y-4">
      <Card className="border-2 card-dense">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Building className="h-5 w-5 text-primary" />
            Dados do Estabelecimento e Perfil
          </CardTitle>
          <CardDescription>
            Configure as informações principais do seu negócio e perfil pessoal
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleEstablishmentSubmit} className="space-y-10">
            {/* Personal Profile Section */}
            <div className="space-y-6">
              <div className="border-b pb-4">
                <h3 className="text-base font-semibold text-foreground flex items-center gap-2 mb-1">
                  <User className="h-5 w-5 text-primary" />
                  Dados Pessoais
                </h3>
                <p className="text-sm text-muted-foreground ml-7">
                  Informações do responsável pelo estabelecimento
                </p>
              </div>
              
              <div className="grid gap-6 lg:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="user_full_name" className="text-sm font-medium">
                    Nome Responsável *
                  </Label>
                  <Input
                    id="user_full_name"
                    name="user_full_name"
                    defaultValue={profile?.full_name || ""}
                    required
                    className="h-11"
                    placeholder="Digite seu nome completo"
                  />
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="user_phone" className="text-sm font-medium">
                    Telefone Pessoal
                  </Label>
                  <Input
                    id="user_phone"
                    name="user_phone"
                    defaultValue={profile?.phone || ""}
                    placeholder="(11) 99999-9999"
                    className="h-11"
                  />
                </div>
              </div>
            </div>
            
            {/* Establishment Info Section */}
            <div className="space-y-6">
              <div className="border-b pb-4">
                <h3 className="text-base font-semibold text-foreground flex items-center gap-2 mb-1">
                  <Building className="h-5 w-5 text-primary" />
                  Informações do Estabelecimento
                </h3>
                <p className="text-sm text-muted-foreground ml-7">
                  Dados principais da sua empresa ou negócio
                </p>
              </div>
              
              <div className="grid gap-6 lg:grid-cols-2">
                <div className="space-y-2 lg:col-span-2">
                  <Label htmlFor="establishment_name" className="text-sm font-medium">
                    Nome do Estabelecimento *
                  </Label>
                  <Input
                    id="establishment_name"
                    name="establishment_name"
                    defaultValue={establishment?.name || ""}
                    required
                    className="h-11"
                    placeholder="Digite o nome do estabelecimento"
                  />
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="establishment_email" className="text-sm font-medium flex items-center gap-2">
                    <Mail className="h-4 w-4 text-muted-foreground" />
                    Email *
                  </Label>
                  <Input
                    id="establishment_email"
                    name="establishment_email"
                    type="email"
                    defaultValue={establishment?.email || ""}
                    required
                    className="h-11"
                    placeholder="contato@estabelecimento.com"
                  />
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="phone" className="text-sm font-medium flex items-center gap-2">
                    <Phone className="h-4 w-4 text-muted-foreground" />
                    Telefone
                  </Label>
                  <Input
                    id="phone"
                    name="phone"
                    defaultValue={establishment?.phone || ""}
                    placeholder="(11) 99999-9999"
                    className="h-11"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="cnpj" className="text-sm font-medium flex items-center gap-2">
                    <Building className="h-4 w-4 text-muted-foreground" />
                    CNPJ
                  </Label>
                  <Input
                    id="cnpj"
                    name="cnpj"
                    defaultValue={establishment?.cnpj || ""}
                    placeholder="00.000.000/0000-00"
                    className="h-11"
                    maxLength={18}
                    onChange={(e) => {
                      // Formata CNPJ enquanto digita
                      const value = e.target.value.replace(/\D/g, '');
                      if (value.length <= 14) {
                        const formatted = value
                          .replace(/^(\d{2})(\d)/, '$1.$2')
                          .replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3')
                          .replace(/\.(\d{3})(\d)/, '.$1/$2')
                          .replace(/(\d{4})(\d)/, '$1-$2');
                        e.target.value = formatted;
                      }
                    }}
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    CNPJ do estabelecimento para cupons não fiscais
                  </p>
                </div>

                <div className="space-y-2 lg:col-span-2">
                  <Label htmlFor="address" className="text-sm font-medium flex items-center gap-2">
                    <MapPin className="h-4 w-4 text-muted-foreground" />
                    Endereço Completo
                  </Label>
                  <Textarea
                    id="address"
                    name="address"
                    defaultValue={establishment?.address || ""}
                    rows={3}
                    className="resize-none"
                    placeholder="Rua, número, bairro, cidade - CEP"
                  />
                </div>

                <div className="space-y-2 lg:col-span-2">
                  <Label className="text-sm font-medium flex items-center gap-2">
                    <CreditCard className="h-4 w-4 text-muted-foreground" />
                    Chave PIX
                  </Label>
                  <div className="p-4 border rounded-lg bg-muted/50">
                    <p className="text-sm text-muted-foreground mb-2">
                      A chave PIX é gerenciada na aba <strong>PIX</strong>. 
                      {establishment?.pix_key_value ? (
                        <span className="text-foreground"> Chave atual: <strong>{establishment.pix_key_value}</strong></span>
                      ) : (
                        <span className="text-orange-600 dark:text-orange-400"> Configure sua chave PIX na aba PIX.</span>
                      )}
                    </p>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setActiveTab('pix')}
                    >
                      <CreditCard className="h-4 w-4 mr-2" />
                      {establishment?.pix_key_value ? 'Editar Chave PIX' : 'Cadastrar Chave PIX'}
                    </Button>
                  </div>
                </div>
              </div>
            </div>

            {/* Financial Settings */}
            <div className="space-y-6">
              <div className="border-b pb-4">
                <h3 className="text-base font-semibold text-foreground flex items-center gap-2 mb-1">
                  <Target className="h-5 w-5 text-primary" />
                  Configurações Financeiras
                </h3>
                <p className="text-sm text-muted-foreground ml-7">
                  Defina taxas e valores padrão para seus pedidos
                </p>
              </div>
              <div className="grid gap-6 lg:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="tax_rate" className="text-sm font-medium">
                    Taxa de Imposto (%)
                  </Label>
                  <Input
                    id="tax_rate"
                    name="tax_rate"
                    type="number"
                    step="0.01"
                    min="0"
                    max="100"
                    defaultValue={establishment?.settings?.tax_rate || ""}
                    placeholder="0.00"
                    className="h-11"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="delivery_fee" className="text-sm font-medium">
                    Taxa de Entrega Padrão (R$)
                  </Label>
                  <Input
                    id="delivery_fee"
                    name="delivery_fee"
                    type="number"
                    step="0.01"
                    min="0"
                    defaultValue={establishment?.settings?.delivery_fee || ""}
                    placeholder="0.00"
                    className="h-11"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="credit_interest_rate_per_day" className="text-sm font-medium">
                    Taxa de Juros por Dia - Vendas Fiado (%)
                  </Label>
                  <Input
                    id="credit_interest_rate_per_day"
                    name="credit_interest_rate_per_day"
                    type="number"
                    step="0.01"
                    min="0"
                    max="100"
                    defaultValue={establishment?.settings?.credit_interest_rate_per_day || ""}
                    placeholder="0.00"
                    className="h-11"
                  />
                  <p className="text-xs text-muted-foreground">
                    Taxa de juros aplicada por dia de atraso em vendas fiado (ex: 1.0 = 1% ao dia)
                  </p>
                </div>
              </div>
            </div>

            {/* Goals Section */}
            <div className="space-y-6">
              <div className="border-b pb-4">
                <h3 className="text-base font-semibold text-foreground flex items-center gap-2 mb-1">
                  <Target className="h-5 w-5 text-primary" />
                  Metas de Vendas
                </h3>
                <p className="text-sm text-muted-foreground ml-7">
                  Defina suas metas de faturamento por período
                </p>
              </div>
              <div className="grid gap-6 lg:grid-cols-3">
                <div className="space-y-2">
                  <Label htmlFor="daily_goal" className="text-sm font-medium">
                    Meta Diária (R$)
                  </Label>
                  <Input
                    id="daily_goal"
                    name="daily_goal"
                    type="number"
                    step="1"
                    min="0"
                    defaultValue={establishment?.daily_goal || ""}
                    placeholder="5000"
                    className="h-11"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="weekly_goal" className="text-sm font-medium">
                    Meta Semanal (R$)
                  </Label>
                  <Input
                    id="weekly_goal"
                    name="weekly_goal"
                    type="number"
                    step="1"
                    min="0"
                    defaultValue={establishment?.weekly_goal || ""}
                    placeholder="20000"
                    className="h-11"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="monthly_goal" className="text-sm font-medium">
                    Meta Mensal (R$)
                  </Label>
                  <Input
                    id="monthly_goal"
                    name="monthly_goal"
                    type="number"
                    step="1"
                    min="0"
                    defaultValue={establishment?.monthly_goal || ""}
                    placeholder="50000"
                    className="h-11"
                  />
                </div>
              </div>
              
              <div className="grid gap-6 lg:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="monthly_orders_goal" className="text-sm font-medium">
                    Meta Mensal de Pedidos
                  </Label>
                  <Input
                    id="monthly_orders_goal"
                    name="monthly_orders_goal"
                    type="number"
                    step="1"
                    min="0"
                    defaultValue={establishment?.monthly_orders_goal || ""}
                    placeholder="300"
                    className="h-11"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="monthly_customers_goal" className="text-sm font-medium">
                    Meta Mensal de Novos Clientes
                  </Label>
                  <Input
                    id="monthly_customers_goal"
                    name="monthly_customers_goal"
                    type="number"
                    step="1"
                    min="0"
                    defaultValue={establishment?.monthly_customers_goal || ""}
                    placeholder="50"
                    className="h-11"
                  />
                </div>
              </div>
            </div>

            {/* Notifications */}
            <div className="flex items-center space-x-3 p-4 rounded-lg bg-muted/50 border">
              <input
                type="checkbox"
                id="enable_notifications"
                name="enable_notifications"
                defaultChecked={establishment?.settings?.enable_notifications || false}
                className="rounded border-input w-5 h-5"
              />
              <Label htmlFor="enable_notifications" className="cursor-pointer">
                Habilitar notificações do sistema
              </Label>
            </div>
            
            <div className="flex justify-end pt-6 border-t">
              <Button type="submit" disabled={saving} size="lg" className="min-w-[200px] h-11">
                <Save className="mr-2 h-4 w-4" />
                {saving ? "Salvando..." : "Salvar Configurações"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </TabsContent>
  );
}
