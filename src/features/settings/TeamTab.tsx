import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { TabsContent } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Users, Trash2 } from "lucide-react";
import type { TeamRole } from "./types";

interface TeamTabProps {
  userRole: TeamRole | null;
  team: any[];
  memberName: string;
  setMemberName: (v: string) => void;
  memberRole: TeamRole;
  setMemberRole: (v: TeamRole) => void;
  memberPin: string;
  setMemberPin: (v: string) => void;
  forceMasterDialog: boolean;
  showMemberForm: boolean;
  setShowMemberForm: React.Dispatch<React.SetStateAction<boolean>>;
  memberFormStep: number;
  setMemberFormStep: (v: number) => void;
  createMember: () => Promise<unknown>;
  removeTeamMember: (memberId: string) => Promise<void>;
}

/** Aba Equipe: lista de membros, cadastro passo a passo e criação do Master. */
export function TeamTab({ userRole, team, memberName, setMemberName, memberRole, setMemberRole, memberPin, setMemberPin, forceMasterDialog, showMemberForm, setShowMemberForm, memberFormStep, setMemberFormStep, createMember, removeTeamMember }: TeamTabProps) {
  return (
    <TabsContent value="team" className="space-y-4">
    {/* Dialog obrigatório para criação do Master se não existir */}
    {forceMasterDialog && (
      <div className="p-4 border rounded-lg bg-yellow-50 text-yellow-900 dark:bg-yellow-900/20 dark:text-yellow-100">
        <p className="text-sm font-medium mb-2">Defina o Usuário Master</p>
        <div className="grid gap-3 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <Label>Nome do Master</Label>
            <Input 
              value={memberName} 
              onChange={(e) => setMemberName(e.target.value)} 
              placeholder="Ex.: Dono"
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  if (memberName.trim() && memberPin.length === 4) {
                    setMemberRole('master');
                    createMember();
                  }
                }
              }}
            />
          </div>
          <div>
            <Label>PIN (4 dígitos)</Label>
            <Input 
              value={memberPin} 
              onChange={(e) => setMemberPin(e.target.value.replace(/\D/g,'').slice(0,4))} 
              placeholder="0000" 
              maxLength={4}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  if (memberName.trim() && memberPin.length === 4) {
                    setMemberRole('master');
                    createMember();
                  }
                }
              }}
            />
          </div>
        </div>
        <div className="flex justify-end mt-3">
          <Button onClick={() => { setMemberRole('master'); createMember(); }}>
            Confirmar Master
          </Button>
        </div>
      </div>
    )}
      <Card className="card-dense">
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Users className="h-5 w-5 text-primary" /> Equipe do Estabelecimento</CardTitle>
          <CardDescription>Crie e gerencie usuários de equipe: Admin, Atendente e Cozinha.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 list-dense">
          <div className="mt-4">
            <h4 className="text-sm font-semibold mb-2 flex items-center justify-between">
              Membros
              {(userRole === 'master' || userRole === 'admin') && (
                <Button
                  size="sm"
                  variant="default"
                  onClick={() => { setShowMemberForm(show => !show); setMemberFormStep(1); setMemberName(''); setMemberRole('admin'); setMemberPin(''); }}
                >
                  {showMemberForm ? 'Cancelar' : '+ Criar novo membro'}
                </Button>
              )}
            </h4>

            {showMemberForm && (userRole === 'master' || userRole === 'admin') && (
              <div className="mb-4 border p-4 rounded-lg bg-muted/50 animate-in fade-in">
                {memberFormStep === 1 && (
                  <div className="flex flex-col gap-2 lg:flex-row items-end">
                    <div className="flex-1">
                      <Label>Nome</Label>
                      <Input 
                        value={memberName} 
                        onChange={e => setMemberName(e.target.value)} 
                        placeholder="Nome do membro"
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && memberName.trim().length > 0) {
                            e.preventDefault();
                            setMemberFormStep(2);
                          }
                        }}
                      />
                    </div>
                    <Button
                      size="sm"
                      className="mt-2 lg:mt-0"
                      onClick={() => memberName.trim().length > 0 && setMemberFormStep(2)}
                      disabled={!memberName.trim()}
                    >
                      Avançar
                    </Button>
                  </div>
                )}
                {memberFormStep === 2 && (
                  <div className="flex flex-col gap-2 lg:flex-row items-end">
                    <div className="flex-1">
                      <Label>Função</Label>
                      <Select value={memberRole} onValueChange={v => setMemberRole(v as any)}>
                        <SelectTrigger 
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              setMemberFormStep(3);
                            }
                          }}
                        >
                          <SelectValue placeholder="Selecione a função" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="admin">Admin</SelectItem>
                          <SelectItem value="atendente">Atendente</SelectItem>
                          <SelectItem value="cozinha">Cozinha</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="flex gap-2 mt-2 lg:mt-0">
                      <Button size="sm" variant="outline" onClick={() => setMemberFormStep(1)}>Voltar</Button>
                      <Button size="sm" onClick={() => setMemberFormStep(3)}>Avançar</Button>
                    </div>
                  </div>
                )}
                {memberFormStep === 3 && (
                  <>
                    {memberRole === 'admin' && (
                      <div className="flex flex-col gap-2 lg:flex-row items-end mb-2">
                        <div className="flex-1">
                          <Label>Senha (4 dígitos)</Label>
                          <Input 
                            value={memberPin} 
                            onChange={e => setMemberPin(e.target.value.replace(/\D/g, '').slice(0,4))} 
                            placeholder="0000" 
                            maxLength={4}
                            onKeyDown={async (e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                if (memberRole === 'admin' && memberPin.length === 4) {
                                  await createMember();
                                  setShowMemberForm(false);
                                  setMemberFormStep(0);
                                } else if (memberRole !== 'admin') {
                                  await createMember();
                                  setShowMemberForm(false);
                                  setMemberFormStep(0);
                                }
                              }
                            }}
                          />
                          <span className="text-xs text-muted-foreground">Obrigatório para Admin</span>
                        </div>
                      </div>
                    )}
                    <div className="flex gap-2">
                      <Button size="sm" variant="outline" onClick={() => setMemberFormStep(2)}>Voltar</Button>
                      <Button
                        size="sm"
                        onClick={async () => {
                          await createMember();
                          setShowMemberForm(false);
                          setMemberFormStep(0);
                        }}
                        disabled={memberRole === 'admin' && memberPin.length !== 4}
                      >
                        Adicionar
                      </Button>
                    </div>
                  </>
                )}
              </div>
            )}

            {team.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nenhum membro cadastrado.</p>
            ) : (
              <div className="grid gap-2">
                {team.map((m) => (
                  <div key={m.id} className="flex items-center justify-between p-3 border rounded-md">
                    <div>
                      <div className="font-medium">{m.name}</div>
                      <div className="text-xs text-muted-foreground">{m.role} • {new Date(m.created_at).toLocaleDateString('pt-BR')}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant={m.active ? 'secondary' : 'outline'}>{m.active ? 'Ativo' : 'Inativo'}</Badge>
                      {/* Remover só aparece: se userRole é master E não é o próprio master */}
                      {userRole === 'master' && m.role !== 'master' && (
                        <Button variant="ghost" size="icon" onClick={() => removeTeamMember(m.id)} title="Remover membro">
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </TabsContent>
  );
}
