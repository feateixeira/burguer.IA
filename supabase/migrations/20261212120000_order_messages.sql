-- Mensagens de WhatsApp enviadas pelo sistema (histórico por pedido) e textos editáveis.
-- Rodar no SQL Editor do Supabase. Pode rodar mais de uma vez.

-- 1. Histórico: cada envio (ou tentativa) fica registrado no pedido
CREATE TABLE IF NOT EXISTS public.order_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  establishment_id UUID NOT NULL REFERENCES public.establishments(id) ON DELETE CASCADE,
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,            -- saiu_entrega | atraso | pronto_retirada | pix | personalizada
  phone TEXT,
  body TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('sent', 'failed')),
  error TEXT,
  sent_by UUID DEFAULT auth.uid(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS order_messages_order_idx ON public.order_messages (order_id, created_at DESC);
CREATE INDEX IF NOT EXISTS order_messages_establishment_idx ON public.order_messages (establishment_id, created_at DESC);

ALTER TABLE public.order_messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Equipe vê e registra mensagens" ON public.order_messages;
CREATE POLICY "Equipe vê e registra mensagens" ON public.order_messages
  FOR ALL TO authenticated
  USING (establishment_id IN (SELECT establishment_id FROM public.profiles WHERE user_id = auth.uid()))
  WITH CHECK (establishment_id IN (SELECT establishment_id FROM public.profiles WHERE user_id = auth.uid()));

-- 2. Textos das mensagens (um por tipo). Sem linha = texto padrão do sistema.
CREATE TABLE IF NOT EXISTS public.message_templates (
  establishment_id UUID NOT NULL REFERENCES public.establishments(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  body TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (establishment_id, kind)
);

ALTER TABLE public.message_templates ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Equipe gerencia textos" ON public.message_templates;
CREATE POLICY "Equipe gerencia textos" ON public.message_templates
  FOR ALL TO authenticated
  USING (establishment_id IN (SELECT establishment_id FROM public.profiles WHERE user_id = auth.uid()))
  WITH CHECK (establishment_id IN (SELECT establishment_id FROM public.profiles WHERE user_id = auth.uid()));

-- Conferência
SELECT 'order_messages' AS tabela, count(*) AS linhas FROM public.order_messages
UNION ALL
SELECT 'message_templates', count(*) FROM public.message_templates;
