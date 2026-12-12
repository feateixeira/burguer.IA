/** Funções puras de texto usadas no cupom e na tela de pedidos. */

// Função para formatar valores monetários no padrão brasileiro
export const formatCurrencyBR = (value: number): string => {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
};

/** Remove forma de pagamento colada no fim do endereço (texto vindo do site / notas). */
export function cleanAddressForReceipt(addr: string): string {
  return addr
    .replace(/,?\s*Forma\s+de\s+pagamento\s*:.*$/i, "")
    .replace(/\s*-\s*Forma\s+de\s+pagamento\s*:.*$/i, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function normalizeReceiptCompare(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9áàâãéêíóôõúç]/g, "");
}

/**
 * Nome limpo para o cupom: não repetir endereço nem "Forma de pagamento" na linha do cliente.
 */
export function receiptCustomerNameOnly(rawName: string | undefined, extractedAddress?: string): string {
  if (!rawName?.trim()) return "";
  let s = rawName.replace(/\s+/g, " ").trim();
  s = cleanAddressForReceipt(s);

  if (extractedAddress) {
    const addrClean = cleanAddressForReceipt(extractedAddress);
    if (addrClean.length >= 4) {
      const a = normalizeReceiptCompare(addrClean);
      const dashIdx = s.search(/\s+-\s+/);
      if (dashIdx > 0) {
        const head = s.slice(0, dashIdx).trim();
        let tail = s.slice(dashIdx).replace(/^\s+-\s+/, "").trim();
        tail = cleanAddressForReceipt(tail);
        const t = normalizeReceiptCompare(tail);
        if (t.length >= 8 && a.length >= 8) {
          const prefix = 12;
          if (
            a.includes(t.slice(0, Math.min(prefix, t.length))) ||
            t.includes(a.slice(0, Math.min(prefix, a.length)))
          ) {
            s = head;
          }
        }
      }
    }
  }

  return cleanAddressForReceipt(s);
}

/**
 * Endereço para o cupom (receiptPrinter usa customerAddress no bloco Endereço:).
 * Suporta texto após "Endereço:" em várias linhas até a próxima seção do pedido site/Na Brasa.
 */
export function extractDeliveryAddressForReceipt(
  orderType: string | undefined,
  notes: string | null | undefined
): string | undefined {
  if (!notes?.trim()) return undefined;
  const text = notes.replace(/\*/g, "");
  const multiline = text.match(
    /Endereç[oa]\s*:\s*([\s\S]*?)(?=\n\s*\n|\n(?:Instruções\s+do\s+Pedido|Forma\s+de\s+entrega|Forma\s+de\s+consumo|Forma\s+de\s+pagamento|Trio\s*:|Cliente\s*:|Subtotal|Total|Taxa)|$)/i
  );
  if (multiline?.[1]) {
    const addr = cleanAddressForReceipt(
      multiline[1]
        .trim()
        .split(/\n+/)
        .map((l) => cleanAddressForReceipt(l))
        .filter(Boolean)
        .join(", ")
    );
    if (addr.length >= 4) return addr;
  }
  const oneLine = text.match(/Endereç[oa]\s*:\s*([^\n]+)/i);
  if (oneLine?.[1]) {
    const addr = cleanAddressForReceipt(oneLine[1].trim());
    if (addr.length >= 4) return addr;
  }
  const en = text.match(/Delivery\s+address\s*:\s*([^\n]+)/i);
  if (en?.[1]) {
    const addr = cleanAddressForReceipt(en[1].trim());
    if (addr.length >= 4) return addr;
  }
  return undefined;
}


export function removeDuplicateReceiptInfo(text: string): string | null {
  if (!text) return null;
  
  let cleaned = text
    .replace(/\s+/g, ' ')
    .replace(/\n/g, ' ')
    .replace(/\r/g, ' ')
    .trim();
  
  cleaned = cleaned
    .replace(/\*?Subtotal[:\s]*R\$\s*[\d.,\s]+/gi, '')
    .replace(/\*?Taxa\s+de\s+entrega[:\s]*R\$\s*[\d.,\s]+/gi, '')
    .replace(/\*?Entrega[:\s]*R\$\s*[\d.,\s]+/gi, '')
    .replace(/\*?Taxa\s+de\s+entrega\s*R\$\s*[\d.,\s]+/gi, '')
    .replace(/\*?Total[:\s]*R\$\s*[\d.,\s]+/gi, '')
    .replace(/\*?TOTAL[:\s]*R\$\s*[\d.,\s]+/gi, '')
    .replace(/\*?Forma\s+de\s+entrega[:\s]*[^\*]*Entrega[^\*]*/gi, '')
    .replace(/\*?Forma\s+entrega[:\s]*[^\*]*Entrega[^\*]*/gi, '')
    .replace(/\*?Entrega[:\s]*[^\*]*Entrega[^\*]*/gi, '')
    .replace(/\*?Forma\s+de\s+entrega[:\s]*[^\*]+/gi, '')
    .replace(/\*?Cliente[:\s]*[^\*]+/gi, '')
    .replace(/\*?Endereço[:\s]*[^\*]+/gi, '')
    .replace(/\*?Endereco[:\s]*[^\*]+/gi, '')
    .replace(/\*?Forma\s+de\s+pagamento[:\s]*[^\*]+/gi, '')
    .replace(/\*?Forma\s+pagamento[:\s]*[^\*]+/gi, '')
    .replace(/\*?Pagamento[:\s]*[^\*]+/gi, '')
    .replace(/\bForma\s+de\s*$/gi, '')
    .replace(/^\s*passado\s*$/gi, '')
    .replace(/\*+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  
  const duplicateKeywords = [
    'subtotal', 'total', 'entrega', 'taxa', 'cliente', 'endereço', 'endereco',
    'pagamento', 'forma', 'cartao', 'cartão', 'dinheiro', 'pix'
  ];
  
  const words = cleaned.toLowerCase().split(/\s+/).filter(w => w.length > 2);
  const duplicateWordCount = words.filter(w => 
    duplicateKeywords.some(kw => w.includes(kw))
  ).length;
  
  if (words.length > 0 && (duplicateWordCount / words.length) > 0.5) {
    return null;
  }
  
  if (!cleaned || cleaned.length < 2) return null;
  
  return cleaned;
}
