import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { TabsContent } from "@/components/ui/tabs";
import { Key, Copy, RefreshCw, Eye, EyeOff } from "lucide-react";
import type { Establishment } from "./types";

interface ApiTabProps {
  establishment: Establishment | null;
  showApiKey: boolean;
  setShowApiKey: (v: boolean) => void;
  generatingApiKey: boolean;
  generateApiKey: () => Promise<void>;
  copyApiKey: () => void;
}

/** Aba API (só Na Brasa): chave de integração do site. */
export function ApiTab({ establishment, showApiKey, setShowApiKey, generatingApiKey, generateApiKey, copyApiKey }: ApiTabProps) {
  return (
    <TabsContent value="api" className="space-y-4">
      <Card className="border-2 card-dense">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Key className="h-5 w-5 text-primary" />
          Integração API
        </CardTitle>
        <CardDescription>
          Configure a API Key para integração com seu site de pedidos
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-4">
          <div className="p-4 rounded-lg bg-muted/50 border">
            <h3 className="font-semibold mb-2">Endpoint de Integração</h3>
            <code className="text-sm bg-background px-2 py-1 rounded">
              POST {(import.meta.env.VITE_SUPABASE_URL?.replace('/rest/v1', '') || 'https://seu-projeto.supabase.co')}/functions/v1/online-order-intake
            </code>
          </div>

          <div className="space-y-2">
            <Label htmlFor="api_key" className="flex items-center gap-2">
              <Key className="h-4 w-4 text-muted-foreground" />
              API Key
            </Label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Input
                  id="api_key"
                  type={showApiKey ? "text" : "password"}
                  value={establishment?.api_key || "Nenhuma API Key gerada"}
                  readOnly
                  className="h-11 pr-10 font-mono text-sm"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="absolute right-1 top-1/2 -translate-y-1/2 h-8 w-8 p-0"
                  onClick={() => setShowApiKey(!showApiKey)}
                >
                  {showApiKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </Button>
              </div>
              {establishment?.api_key && (
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  onClick={copyApiKey}
                >
                  <Copy className="h-4 w-4" />
                </Button>
              )}
              <Button
                type="button"
                variant="default"
                size="lg"
                onClick={generateApiKey}
                disabled={generatingApiKey}
              >
                <RefreshCw className={`h-4 w-4 ${generatingApiKey ? 'animate-spin' : ''}`} />
              </Button>
            </div>
            <p className="text-sm text-muted-foreground">
              {establishment?.api_key 
                ? "Use esta chave no header X-Estab-Key das requisições"
                : "Clique no botão para gerar uma nova API Key"}
            </p>
          </div>

          <div className="p-4 rounded-lg bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800">
            <h4 className="font-semibold text-sm mb-2 text-blue-900 dark:text-blue-100">
              Como usar:
            </h4>
            <ol className="text-sm space-y-1 text-blue-800 dark:text-blue-200 list-decimal list-inside">
              <li>Gere uma API Key clicando no botão de atualizar</li>
              <li>Configure seu site para enviar o header <code className="bg-blue-100 dark:bg-blue-900 px-1 rounded">X-Estab-Key</code></li>
              <li>Inclua também o header <code className="bg-blue-100 dark:bg-blue-900 px-1 rounded">Idempotency-Key</code> com um UUID único</li>
              <li>Envie os pedidos no formato JSON especificado</li>
              <li>
                Várias unidades no mesmo site: inclua{" "}
                <code className="bg-blue-100 dark:bg-blue-900 px-1 rounded">estabelecimento_slug</code>{" "}
                no body (ex: <code className="bg-blue-100 dark:bg-blue-900 px-1 rounded">brazlandia</code>,{" "}
                <code className="bg-blue-100 dark:bg-blue-900 px-1 rounded">vicente-pires</code>) ou o header{" "}
                <code className="bg-blue-100 dark:bg-blue-900 px-1 rounded">X-Site-Unit-Slug</code>
              </li>
            </ol>
          </div>
        </div>
      </CardContent>
    </Card>
    </TabsContent>
  );
}
