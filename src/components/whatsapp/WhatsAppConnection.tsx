import { useState, type FormEvent } from "react";
import { CheckCircle2, KeyRound, Loader2, PlugZap, RefreshCw, Send, Smartphone } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  DEFAULT_WHATSAPP_URL,
  fetchWhatsStatus,
  logoutWhatsApp,
  saveWhatsConfig,
  sendWhatsApp,
  useWhatsConfig,
  useWhatsStatus,
  WhatsError,
} from "@/lib/whatsapp";

/** Configuração da chave, QR Code, status e mensagem de teste do serviço local. */
export function WhatsAppConnection() {
  const cfg = useWhatsConfig();
  const { status, state, loading, refresh } = useWhatsStatus();
  const [editing, setEditing] = useState(false);

  if (!cfg || editing || state === "unauthorized") {
    return (
      <KeyForm
        invalid={state === "unauthorized" && !editing}
        initialUrl={cfg?.url}
        onCancel={cfg && editing ? () => setEditing(false) : undefined}
        onSaved={() => setEditing(false)}
      />
    );
  }

  return (
    <div className="grid gap-6">
      <Card>
        <CardHeader className="flex-row items-start justify-between space-y-0">
          <div>
            <CardTitle>Conexão</CardTitle>
            <CardDescription>Serviço deste computador: {cfg.url}</CardDescription>
          </div>
          <StateBadge state={loading ? undefined : state} />
        </CardHeader>
        <CardContent className="flex min-h-[260px] flex-col items-center justify-center gap-4 text-center">
          {loading || state === "starting" ? (
            <>
              <Loader2 className="h-10 w-10 animate-spin text-success" />
              <p className="text-muted-foreground">Abrindo o WhatsApp… pode levar alguns segundos.</p>
            </>
          ) : state === "offline" ? (
            <>
              <PlugZap className="h-10 w-10 text-destructive" />
              <div className="space-y-1">
                <p className="font-semibold">O serviço de WhatsApp não está aberto neste computador.</p>
                <p className="text-sm text-muted-foreground">
                  Ele abre sozinho quando o Windows liga. Se acabou de instalar, reinicie o PC ou rode{" "}
                  <code className="rounded bg-muted px-1">iniciar.cmd</code> na pasta do serviço.
                </p>
              </div>
              <Button variant="outline" onClick={refresh}>
                <RefreshCw className="mr-2 h-4 w-4" /> Verificar de novo
              </Button>
            </>
          ) : state === "qr" && status?.qr ? (
            <>
              <img src={status.qr} alt="QR Code do WhatsApp" width={256} height={256} className="rounded-lg border bg-white p-2" />
              <p className="max-w-sm text-sm text-muted-foreground">
                No celular da loja: WhatsApp → <b>Aparelhos conectados</b> → <b>Conectar aparelho</b> e aponte para o código.
              </p>
            </>
          ) : state === "ready" ? (
            <>
              <CheckCircle2 className="h-12 w-12 text-success" />
              <div>
                <p className="text-xl font-semibold text-success">Conectado</p>
                {status?.account && (
                  <p className="text-muted-foreground">
                    {status.account.name} {status.account.number && `· +${status.account.number}`}
                  </p>
                )}
              </div>
              <DisconnectButton onDone={refresh} />
            </>
          ) : (
            <>
              <Smartphone className="h-10 w-10 text-destructive" />
              <p className="font-semibold">WhatsApp desconectado. Gerando um novo QR Code…</p>
              {status?.error && <p className="text-sm text-muted-foreground">{status.error}</p>}
            </>
          )}
        </CardContent>
      </Card>

      {state === "ready" && <TestMessage />}

      <div className="flex justify-end">
        <Button variant="ghost" size="sm" onClick={() => setEditing(true)}>
          <KeyRound className="mr-2 h-4 w-4" /> Trocar chave ou endereço
        </Button>
      </div>
    </div>
  );
}

function StateBadge({ state }: { state?: string }) {
  if (!state) return null;
  const map: Record<string, [string, string]> = {
    ready: ["Online", "border-success text-success"],
    qr: ["Aguardando QR", "border-warning text-warning"],
    starting: ["Iniciando", "border-warning text-warning"],
  };
  const [label, cls] = map[state] ?? ["Offline", "border-destructive text-destructive"];
  return (
    <Badge variant="outline" className={cls}>
      {label}
    </Badge>
  );
}

function KeyForm({
  invalid,
  initialUrl,
  onCancel,
  onSaved,
}: {
  invalid: boolean;
  initialUrl?: string;
  onCancel?: () => void;
  onSaved: () => void;
}) {
  const [token, setToken] = useState("");
  const [url, setUrl] = useState(initialUrl || DEFAULT_WHATSAPP_URL);
  const [checking, setChecking] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const cfg = { url: url.trim().replace(/\/$/, ""), token: token.trim() };
    if (!cfg.token) return;
    setChecking(true);
    const st = await fetchWhatsStatus(cfg);
    setChecking(false);
    if (st.state === "offline") return toast.error(`Nada respondendo em ${cfg.url}. O serviço está aberto?`);
    if (st.state === "unauthorized") return toast.error("Chave incorreta.");
    saveWhatsConfig(cfg);
    toast.success("WhatsApp configurado neste computador.");
    onSaved();
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Configurar neste computador</CardTitle>
        <CardDescription>
          {invalid
            ? "A chave salva não confere com a do serviço. Cole a chave atual."
            : "Faça isso uma vez em cada PC que vai enviar mensagens."}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ol className="mb-6 list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
          <li>Instale o serviço de WhatsApp no PC da loja (instalar.ps1).</li>
          <li>
            Neste PC, abra{" "}
            <a className="text-primary underline" href={url} target="_blank" rel="noreferrer">
              {url}
            </a>{" "}
            e copie a chave de acesso.
          </li>
          <li>Cole a chave abaixo.</li>
        </ol>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="wa-token">Chave de acesso</Label>
            <Input id="wa-token" type="password" autoComplete="off" value={token} onChange={(e) => setToken(e.target.value)} required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="wa-url">Endereço do serviço</Label>
            <Input id="wa-url" value={url} onChange={(e) => setUrl(e.target.value)} />
          </div>
          <div className="flex gap-2">
            <Button type="submit" disabled={checking || !token.trim()} className="bg-success hover:bg-success/90">
              {checking && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Salvar
            </Button>
            {onCancel && (
              <Button type="button" variant="ghost" onClick={onCancel}>
                Cancelar
              </Button>
            )}
            {initialUrl && (
              <Button
                type="button"
                variant="ghost"
                className="ml-auto text-destructive"
                onClick={() => {
                  saveWhatsConfig(null);
                  onSaved();
                }}
              >
                Remover deste PC
              </Button>
            )}
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function DisconnectButton({ onDone }: { onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  return (
    <Button
      variant="outline"
      className="border-destructive/30 text-destructive hover:bg-destructive/10"
      disabled={busy}
      onClick={async () => {
        if (!confirm("Desconectar este número? Será preciso escanear o QR Code de novo.")) return;
        setBusy(true);
        try {
          await logoutWhatsApp();
          toast.success("Número desconectado.");
        } catch (e) {
          toast.error(e instanceof WhatsError ? e.message : "Erro ao desconectar.");
        } finally {
          setBusy(false);
          onDone();
        }
      }}
    >
      Desconectar número
    </Button>
  );
}

function TestMessage() {
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await sendWhatsApp(phone, "Teste do Burguer.IA: o WhatsApp da loja está funcionando ✅");
      toast.success("Mensagem de teste enviada.");
    } catch (err) {
      toast.error(err instanceof WhatsError ? err.message : "Erro ao enviar.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Mensagem de teste</CardTitle>
        <CardDescription>Mande uma mensagem para o seu celular e confira se chegou.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="flex gap-2">
          <Input placeholder="(61) 99999-9999" value={phone} onChange={(e) => setPhone(e.target.value)} required inputMode="tel" />
          <Button type="submit" disabled={busy}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            <span className="ml-2">Enviar</span>
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
