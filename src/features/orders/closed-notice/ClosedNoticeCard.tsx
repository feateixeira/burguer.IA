import { useState } from "react";
import { Link } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useCurrentEstablishment } from "@/hooks/useCurrentEstablishment";
import { usePlanAccess } from "@/hooks/usePlanAccess";
import { useWhatsStatus } from "@/lib/whatsapp";
import { TemplateFields } from "../messages/TemplatesEditor";
import { CLOSED_NOTICE_KINDS, OPENING_VARIABLE, TEMPLATE_VARIABLES } from "../messages/templates";
import { saveNoticeSettings, useNoticeHours, useNoticeSettings } from "./api";
import { PACES, type ClosedNoticeSettings, type Pace } from "./rules";

const VARIABLES = [...TEMPLATE_VARIABLES.filter((v) => v.key !== "{pix}"), OPENING_VARIABLE];

/** Configurações > Horários: aviso automático para pedidos recebidos com a loja fechada. */
export function ClosedNoticeCard({ establishmentId }: { establishmentId: string }) {
  const qc = useQueryClient();
  const { hasWhatsAppAccess } = usePlanAccess();
  const { data: establishment } = useCurrentEstablishment();
  const { data: settings } = useNoticeSettings(establishmentId);
  const { data: hours } = useNoticeHours(establishmentId, true);
  const { state, loading } = useWhatsStatus();
  const [saving, setSaving] = useState(false);

  if (!hasWhatsAppAccess) return null;

  const save = async (patch: Partial<ClosedNoticeSettings>, message: string) => {
    if (!settings) return;
    setSaving(true);
    try {
      await saveNoticeSettings(establishmentId, { ...settings, ...patch });
      await qc.invalidateQueries({ queryKey: ["closed-notice"] });
      toast.success(message);
    } catch (e) {
      toast.error(`Não foi possível salvar: ${(e as Error).message}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <MessageCircle className="h-5 w-5 text-primary" />
          Aviso automático fora do horário
        </CardTitle>
        <CardDescription>
          Quem pedir pelo site com a loja fechada recebe um aviso no WhatsApp dizendo quando vocês voltam.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="flex items-center justify-between gap-4 rounded-lg border bg-muted/50 p-4">
          <div className="space-y-0.5">
            <Label htmlFor="closed_notice" className="cursor-pointer">
              Enviar aviso automaticamente
            </Label>
            <p className="text-sm text-muted-foreground">
              Um aviso por cliente, só para pedidos que chegarem depois de ligar. Salva na hora.
            </p>
          </div>
          <Switch
            id="closed_notice"
            checked={settings?.enabled ?? false}
            disabled={!settings || saving}
            onCheckedChange={(enabled) =>
              save(
                { enabled, since: enabled ? new Date().toISOString() : (settings?.since ?? null) },
                enabled ? "Aviso automático ligado." : "Aviso automático desligado.",
              )
            }
          />
        </div>

        {settings?.enabled && (
          <>
            {hours && !hours.weekly.length && (
              <Warning>
                Salve os horários da semana abaixo. Sem eles o sistema não sabe quando a loja está fechada e não envia avisos.
              </Warning>
            )}
            {!loading && state !== "ready" && (
              <Warning>
                O WhatsApp da loja não está conectado neste computador. Os avisos saem do computador onde ele está conectado.{" "}
                <Link to="/gold/whatsapp" className="font-medium underline">
                  Ver conexão
                </Link>
              </Warning>
            )}
            <p className="text-sm text-muted-foreground">
              O computador da loja precisa ficar ligado, com o sistema aberto e o WhatsApp conectado. Se estiver desligado, o
              aviso sai quando ele voltar, desde que a loja ainda esteja fechada e o pedido tenha menos de 12 horas.
            </p>

            <div className="space-y-2">
              <Label htmlFor="closed_notice_pace">Espera aleatória antes de cada aviso</Label>
              <Select
                value={settings.pace}
                disabled={saving}
                onValueChange={(pace) => save({ pace: pace as Pace }, "Tempo de espera salvo.")}
              >
                <SelectTrigger id="closed_notice_pace" className="max-w-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(PACES).map(([value, p]) => (
                    <SelectItem key={value} value={value}>
                      {p.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-sm text-muted-foreground">
                O sistema sorteia um tempo novo para cada mensagem, o que diminui o risco de bloqueio do número.
              </p>
            </div>

            {establishment && (
              <TemplateFields
                establishment={establishment}
                kinds={CLOSED_NOTICE_KINDS}
                variables={VARIABLES}
                opening="amanhã às 18:00"
              />
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}

function Warning({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-2 rounded-md border border-warning/30 bg-warning/10 p-3 text-sm text-warning">
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{children}</span>
    </div>
  );
}
