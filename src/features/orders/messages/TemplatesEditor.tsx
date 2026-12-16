import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { CurrentEstablishment } from "@/hooks/useCurrentEstablishment";
import { saveMessageTemplate, useMessageTemplates, type Templates } from "./api";
import { DEFAULT_TEMPLATES, MESSAGE_KINDS, renderTemplate, TEMPLATE_VARIABLES } from "./templates";

const SAMPLE_ORDER = { order_number: "1234", customer_name: "Maria Souza", total_amount: 52.9, order_type: "delivery" };

/** Edita os textos dos avisos de WhatsApp da loja, com prévia. */
export function TemplatesEditor({ establishment }: { establishment: CurrentEstablishment }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Textos das mensagens</CardTitle>
        <CardDescription>
          Use as variáveis abaixo: o sistema troca pelos dados do pedido na hora de enviar.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <TemplateFields establishment={establishment} kinds={MESSAGE_KINDS} variables={TEMPLATE_VARIABLES} />
      </CardContent>
    </Card>
  );
}

interface TemplateFieldsProps {
  establishment: CurrentEstablishment;
  kinds: { kind: keyof Templates; label: string; hint: string }[];
  variables: { key: string; label: string }[];
  /** Exemplo de {abertura} na prévia */
  opening?: string;
}

/** Campos de texto com prévia, um por tipo de mensagem. */
export function TemplateFields({ establishment, kinds, variables, opening }: TemplateFieldsProps) {
  const { data: saved, isLoading } = useMessageTemplates(establishment.id);
  const [draft, setDraft] = useState<Templates | null>(null);
  const [saving, setSaving] = useState<string | null>(null);
  const qc = useQueryClient();

  useEffect(() => {
    if (saved) setDraft(saved);
  }, [saved]);

  if (isLoading || !draft) {
    return (
      <div className="flex justify-center py-10">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const save = async (kind: keyof Templates) => {
    setSaving(kind);
    try {
      await saveMessageTemplate(establishment.id, kind, draft[kind]);
      await qc.invalidateQueries({ queryKey: ["message-templates", establishment.id] });
      toast.success("Texto salvo.");
    } catch (e) {
      toast.error(`Não foi possível salvar: ${(e as Error).message}`);
    } finally {
      setSaving(null);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        {variables.map((v) => (
          <span key={v.key}>
            <code className="rounded bg-muted px-1 text-foreground">{v.key}</code> {v.label}
          </span>
        ))}
      </div>
      {kinds.map(({ kind, label, hint }) => {
        const changed = draft[kind] !== saved?.[kind];
        const isDefault = draft[kind].trim() === DEFAULT_TEMPLATES[kind].trim();
        return (
          <div key={kind} className="grid gap-3 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor={`tpl-${kind}`}>
                {label} <span className="font-normal text-muted-foreground">· {hint}</span>
              </Label>
              <Textarea
                id={`tpl-${kind}`}
                rows={kind === "pix" ? 9 : 5}
                value={draft[kind]}
                onChange={(e) => setDraft({ ...draft, [kind]: e.target.value })}
              />
              <div className="flex gap-2">
                <Button size="sm" disabled={!changed || !draft[kind].trim() || saving === kind} onClick={() => save(kind)}>
                  {saving === kind && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Salvar
                </Button>
                {!isDefault && (
                  <Button size="sm" variant="ghost" onClick={() => setDraft({ ...draft, [kind]: DEFAULT_TEMPLATES[kind] })}>
                    <RotateCcw className="mr-2 h-4 w-4" />
                    Texto padrão
                  </Button>
                )}
              </div>
            </div>
            <div className="space-y-2">
              <p className="text-sm font-medium text-muted-foreground">Prévia</p>
              <div className="whitespace-pre-wrap rounded-lg bg-[#dcf8c6] p-3 text-sm text-neutral-900 shadow-sm">
                {renderTemplate(draft[kind], SAMPLE_ORDER, establishment, opening) || "…"}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
