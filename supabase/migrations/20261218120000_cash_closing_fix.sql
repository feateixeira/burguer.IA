-- Fechamento de caixa: cada pedido entra em um caixa só, pagamento dividido entra
-- em cada forma pelo valor pago nela, e sangria/suprimento entram no dinheiro esperado.
-- Rodar no SQL Editor do Supabase. Pode rodar mais de uma vez.

-- 1. Caixa em que o pedido foi contado
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS cash_session_id UUID REFERENCES public.cash_sessions(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_orders_cash_session ON public.orders (cash_session_id) WHERE cash_session_id IS NOT NULL;

-- Pedido que vale como dinheiro recebido no caixa
CREATE OR REPLACE FUNCTION public.order_counts_in_cash(
  p_status TEXT, p_payment_status TEXT, p_is_credit_sale BOOLEAN, p_credit_received_at TIMESTAMPTZ
) RETURNS BOOLEAN
LANGUAGE sql IMMUTABLE AS $$
  SELECT p_status IN ('completed', 'ready')
     AND p_payment_status = 'paid'
     AND (COALESCE(p_is_credit_sale, false) = false OR p_credit_received_at IS NOT NULL);
$$;

-- 2. Ao ser concluído e pago, o pedido fica no caixa aberto naquele momento (uma vez só)
CREATE OR REPLACE FUNCTION public.assign_order_cash_session()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.cash_session_id IS NULL
     AND public.order_counts_in_cash(NEW.status, NEW.payment_status, NEW.is_credit_sale, NEW.credit_received_at) THEN
    SELECT cs.id INTO NEW.cash_session_id
    FROM public.cash_sessions cs
    WHERE cs.establishment_id = NEW.establishment_id AND cs.status = 'open'
    ORDER BY cs.opened_at DESC
    LIMIT 1;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_assign_order_cash_session ON public.orders;
CREATE TRIGGER trg_assign_order_cash_session
  BEFORE INSERT OR UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.assign_order_cash_session();

-- 3. Pedidos concluídos com o caixa fechado entram no próximo caixa aberto
CREATE OR REPLACE FUNCTION public.claim_orders_for_new_cash_session()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_since TIMESTAMPTZ;
BEGIN
  IF NEW.status <> 'open' THEN
    RETURN NEW;
  END IF;

  SELECT max(cs.closed_at) INTO v_since
  FROM public.cash_sessions cs
  WHERE cs.establishment_id = NEW.establishment_id AND cs.id <> NEW.id AND cs.closed_at IS NOT NULL;

  UPDATE public.orders o
  SET cash_session_id = NEW.id
  WHERE o.establishment_id = NEW.establishment_id
    AND o.cash_session_id IS NULL
    AND o.status <> 'cancelled'
    AND public.order_counts_in_cash(o.status, o.payment_status, o.is_credit_sale, o.credit_received_at)
    AND COALESCE(o.credit_received_at, o.updated_at, o.created_at) >= COALESCE(v_since, NEW.opened_at - interval '1 day');

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_claim_orders_for_new_cash_session ON public.cash_sessions;
CREATE TRIGGER trg_claim_orders_for_new_cash_session
  AFTER INSERT ON public.cash_sessions
  FOR EACH ROW EXECUTE FUNCTION public.claim_orders_for_new_cash_session();

-- 4. Pedidos antigos: o caixa aberto quando foram feitos; sem caixa aberto, o próximo que abriu
--    (as linhas são atualizadas sem disparar o gatilho do passo 2)
ALTER TABLE public.orders DISABLE TRIGGER trg_assign_order_cash_session;

UPDATE public.orders o
SET cash_session_id = (
  SELECT cs.id
  FROM public.cash_sessions cs
  WHERE cs.establishment_id = o.establishment_id
    AND COALESCE(cs.closed_at, 'infinity'::timestamptz) > COALESCE(o.credit_received_at, o.created_at)
  ORDER BY
    (cs.opened_at <= COALESCE(o.credit_received_at, o.created_at)) DESC,
    CASE WHEN cs.opened_at <= COALESCE(o.credit_received_at, o.created_at) THEN -extract(epoch FROM cs.opened_at)
         ELSE extract(epoch FROM cs.opened_at) END
  LIMIT 1
)
WHERE o.cash_session_id IS NULL
  AND o.status <> 'cancelled'
  AND public.order_counts_in_cash(o.status, o.payment_status, o.is_credit_sale, o.credit_received_at);

ALTER TABLE public.orders ENABLE TRIGGER trg_assign_order_cash_session;

-- 5. Totais esperados do caixa
CREATE OR REPLACE FUNCTION public.compute_cash_session_totals(
  p_session_id UUID
)
RETURNS TABLE (
  expected_cash NUMERIC,
  expected_pix NUMERIC,
  expected_debit NUMERIC,
  expected_credit NUMERIC,
  expected_total NUMERIC,
  rejected_total NUMERIC
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_session RECORD;
  v_is_na_brasa BOOLEAN := FALSE;
  v_closed_at TIMESTAMPTZ;
  v_moves NUMERIC;
BEGIN
  SELECT cs.* INTO v_session FROM public.cash_sessions cs WHERE cs.id = p_session_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Sessão não encontrada';
  END IF;

  v_closed_at := COALESCE(v_session.closed_at, now());
  SELECT LOWER(TRIM(e.name)) = 'na brasa' INTO v_is_na_brasa
  FROM public.establishments e WHERE e.id = v_session.establishment_id;

  WITH counted AS (
    SELECT
      o.payment_method AS m1,
      NULLIF(TRIM(o.payment_method_2), '') AS m2,
      CASE WHEN o.is_credit_sale = true AND o.credit_received_at IS NOT NULL
           THEN COALESCE(o.credit_total_with_interest, o.total_amount)
           ELSE o.total_amount END AS total,
      -- Pagamento dividido: a 2ª forma fica com o valor informado e a 1ª com o restante,
      -- assim as duas partes sempre somam o total do pedido
      LEAST(GREATEST(COALESCE(o.payment_amount_2, 0), 0), o.total_amount) AS amount2
    FROM public.orders o
    WHERE o.cash_session_id = p_session_id
      AND o.status <> 'cancelled'
      AND public.order_counts_in_cash(o.status, o.payment_status, o.is_credit_sale, o.credit_received_at)
      AND (
        NOT COALESCE(v_is_na_brasa, false)
        OR (o.source_domain IS NOT NULL AND LOWER(o.source_domain) LIKE '%hamburguerianabrasa%' AND o.accepted_and_printed_at IS NOT NULL)
        OR (o.source_domain IS NULL OR o.channel != 'online' OR o.origin != 'site')
      )
  ),
  parts AS (
    SELECT m1 AS method, CASE WHEN m2 IS NULL THEN total ELSE total - amount2 END AS amount FROM counted
    UNION ALL
    SELECT m2, amount2 FROM counted WHERE m2 IS NOT NULL
  ),
  kinds AS (
    SELECT
      CASE
        WHEN LOWER(TRIM(method)) IN ('dinheiro', 'cash') THEN 'cash'
        WHEN LOWER(TRIM(method)) = 'pix' THEN 'pix'
        WHEN LOWER(method) LIKE '%cartao%' OR LOWER(method) LIKE '%cartão%' THEN 'card'
        ELSE 'other'
      END AS kind,
      amount
    FROM parts
  )
  SELECT
    COALESCE(SUM(amount) FILTER (WHERE kind = 'cash'), 0),
    COALESCE(SUM(amount) FILTER (WHERE kind = 'pix'), 0),
    COALESCE(SUM(amount) FILTER (WHERE kind = 'card'), 0)
  INTO expected_cash, expected_pix, expected_debit
  FROM kinds;

  -- Dinheiro na gaveta = troco inicial + vendas em dinheiro + suprimentos - sangrias
  SELECT COALESCE(SUM(CASE WHEN ct.type = 'deposit' THEN ct.amount ELSE -ct.amount END), 0)
  INTO v_moves
  FROM public.cash_transactions ct
  WHERE ct.cash_session_id = p_session_id;

  expected_cash := COALESCE(v_session.opening_amount, 0) + expected_cash + v_moves;
  expected_credit := 0;
  expected_total := expected_cash + expected_pix + expected_debit;

  SELECT COALESCE(SUM(o.total_amount), 0)
  INTO rejected_total
  FROM public.orders o
  WHERE o.establishment_id = v_session.establishment_id
    AND o.status = 'cancelled'
    AND o.rejection_reason IS NOT NULL
    AND o.created_at >= v_session.opened_at
    AND o.created_at < v_closed_at;

  RETURN QUERY SELECT expected_cash, expected_pix, expected_debit, expected_credit, expected_total, rejected_total;
END;
$$;

GRANT EXECUTE ON FUNCTION public.compute_cash_session_totals(UUID) TO authenticated;

-- 6. Conferência do supervisor: grava também o esperado recalculado,
--    para a tela e a diferença usarem os mesmos números
CREATE OR REPLACE FUNCTION public.sync_cash_session_expected_on_validate()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  t RECORD;
BEGIN
  IF OLD.status = 'pending_review' AND NEW.status = 'closed' THEN
    SELECT * INTO t FROM public.compute_cash_session_totals(NEW.id);
    NEW.expected_cash := t.expected_cash;
    NEW.expected_pix := t.expected_pix;
    NEW.expected_debit := t.expected_debit;
    NEW.expected_credit := t.expected_credit;
    NEW.expected_total := t.expected_total;
    NEW.expected_amount := t.expected_total;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_cash_session_expected_on_validate ON public.cash_sessions;
CREATE TRIGGER trg_sync_cash_session_expected_on_validate
  BEFORE UPDATE ON public.cash_sessions
  FOR EACH ROW EXECUTE FUNCTION public.sync_cash_session_expected_on_validate();

-- Conferência: caixas e pedidos ligados a eles
SELECT cs.opened_at, cs.status, count(o.id) AS pedidos
FROM public.cash_sessions cs
LEFT JOIN public.orders o ON o.cash_session_id = cs.id
GROUP BY cs.id, cs.opened_at, cs.status
ORDER BY cs.opened_at DESC
LIMIT 10;
