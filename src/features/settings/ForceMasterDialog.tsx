import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { TeamRole } from "./types";

interface ForceMasterDialogProps {
  forceMasterDialog: boolean;
  memberName: string;
  setMemberName: (v: string) => void;
  setMemberRole: (v: TeamRole) => void;
  memberPin: string;
  setMemberPin: (v: string) => void;
  createMember: () => Promise<unknown>;
}

/** Primeiro acesso: obriga criar o usuário Master. */
export function ForceMasterDialog({ forceMasterDialog, memberName, setMemberName, setMemberRole, memberPin, setMemberPin, createMember }: ForceMasterDialogProps) {
  return (
    <>
      {forceMasterDialog && (
        <div className="fixed inset-0 z-[3000] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40"></div>
          <div className="relative w-full max-w-md rounded-xl border border-border bg-card text-card-foreground shadow-xl p-5">
            <h3 className="text-lg font-semibold mb-2">Definir Usuário Master</h3>
            <p className="text-sm text-muted-foreground mb-4">Crie o usuário Master (dono) deste estabelecimento. Ele terá acesso total.</p>
            <div className="grid gap-3">
              <div>
                <Label>Nome</Label>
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
                <p className="text-xs text-muted-foreground mt-1">Este PIN será solicitado para ações críticas.</p>
              </div>
            </div>
            <div className="flex justify-end gap-2 mt-4">
              <Button onClick={() => { setMemberRole('master'); createMember(); }}>
                Confirmar Master
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
