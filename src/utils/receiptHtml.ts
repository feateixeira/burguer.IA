/** Pedaços do cupom iguais nos dois layouts (receiptPrinter e receiptPrinterNaBrasa). */
import { sanitizeReceiptNotesForItem } from "@/utils/receiptItemNotes";

export interface ReceiptItem {
  name: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  notes?: string;
  /** Observação já organizada (uma informação por linha): imprime tudo, sem reinterpretar. */
  exactNotes?: boolean;
}

export function escapeHtmlReceipt(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const ORDER_TYPE_LABELS: Record<string, string> = {
  delivery: "ENTREGA",
  entrega: "ENTREGA",
  pickup: "RETIRADA",
  takeout: "RETIRADA",
  dine_in: "RETIRADA",
  retirada: "RETIRADA",
  balcao: "BALCÃO",
};

export function receiptOrderTypeLabel(orderType: string | null | undefined): string {
  const type = (orderType || "").trim();
  return ORDER_TYPE_LABELS[type.toLowerCase()] ?? type.toUpperCase();
}

/** Junta quebra de linha comum em preços: "(R$\n8.00)" → "(R$ 8.00)" */
function joinBrokenPriceFragments(s: string): string {
  return s
    .replace(/\(\s*R\$\s*\r?\n\s*([\d.,]+)\s*\)/gi, "(R$ $1)")
    .replace(/\(\s*R\$\s*\r?\n/gi, "(R$ ");
}

function normalizeAddonDedupKey(s: string): string {
  return s
    .replace(/\u00a0/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

/** Escapa o texto e envolve (R$ x,xx) em span para não quebrar no meio na impressão */
function nowrapPriceSegments(text: string): string {
  return escapeHtmlReceipt(text).replace(/\(\s*\+?\s*R\$\s*[\d.,]+\s*\)/gi, (m) => {
    const compact = m.replace(/\s+/g, "\u00a0");
    return `<span style="white-space:nowrap">${compact}</span>`;
  });
}

/**
 * Separa observações (molho, trio, etc.) de adicionais, sem duplicar texto.
 * Ordem desejada na impressão: infos primeiro (molho em cima), depois bloco Adicionais com linhas +.
 */
function normalizeItemNotes(
  notes?: string,
  itemName?: string
): { addonLines: string[]; infoLines: string[] } {
  const addonLines: string[] = [];
  const infoLines: string[] = [];
  const sanitized = sanitizeReceiptNotesForItem(itemName || "", notes);
  if (!sanitized?.trim()) return { addonLines, infoLines };

  const raw = joinBrokenPriceFragments(sanitized.replace(/\|/g, "\n"));
  const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

  const pushUniqueAddon = (text: string) => {
    const parts = text.split(/,\s+/).map((p) => p.trim()).filter(Boolean);
    for (const part of parts) {
      let t = part.replace(/^[-+]\s*/, "").trim();
      if (!t) continue;
      
      const qtyMatch = /^(\d+x)\s+(.*)/i.exec(t);
      if (qtyMatch) {
        t = `(${qtyMatch[1]}) ${qtyMatch[2]}`;
      }

      const key = normalizeAddonDedupKey(t);
      if (!addonLines.some((a) => normalizeAddonDedupKey(a) === key)) {
        addonLines.push(t);
      }
    }
  };

  let collectingAddons = false;

  for (const originalLine of lines) {
    // Depois de "Obs:" é texto do cliente, não continuação do último adicional.
    if (/^Obs:/i.test(originalLine)) collectingAddons = false;
    let line = originalLine.replace(/^Obs:\s*/i, "").trim();
    if (!line) continue;

    if (/^Adicionais:\s*/i.test(line)) {
      collectingAddons = true;
      const rest = line.replace(/^Adicionais:\s*/i, "").trim();
      if (rest) pushUniqueAddon(rest);
      continue;
    }

    if (collectingAddons) {
      if (/^[-+]?\s*\d+\s*x/i.test(line) || /^\(\d+x\)/i.test(line) || /^[-+]\s/.test(line)) {
        pushUniqueAddon(line);
        continue;
      }
      if (/^(Molho:|Molho especial:|Trio:|Bebida:|Opção:|Observação:)/i.test(line)) {
        collectingAddons = false;
      } else if (addonLines.length > 0) {
        addonLines[addonLines.length - 1] = `${addonLines[addonLines.length - 1]} ${line}`
          .replace(/\s+/g, " ")
          .trim();
        continue;
      } else {
        collectingAddons = false;
      }
    }

    if (/^[-+]?\s*\d+\s*x/i.test(line) || /^\(\d+x\)/i.test(line)) {
      pushUniqueAddon(line);
      continue;
    }
    // Ex.: "+ Blend carne 130g (R$ 8,00)" sem padrão Nx
    if (/^[-+]\s/.test(line)) {
      pushUniqueAddon(line);
      continue;
    }

    line = line.replace(/^(Molhos?)\s*:/i, "Molho:");
    line = line.replace(/^Molho especial\s*:/i, "Molho especial:");
    if (/^(Molho:|Molho especial:|Trio:|Bebida:|Opção:|Observação:)/i.test(line)) {
      infoLines.push(line);
    } else if (!/^Adicionais:/i.test(line)) {
      infoLines.push(line);
    }
  }

  const addonKeys = new Set(addonLines.map(normalizeAddonDedupKey));
  const filteredInfo = infoLines.filter((l) => {
    if (addonKeys.has(normalizeAddonDedupKey(l))) return false;
    const withoutMolho = l.replace(/^Molho:\s*/i, "").trim();
    if (addonKeys.has(normalizeAddonDedupKey(withoutMolho))) return false;
    return true;
  });

  const uniqueInfo = [...new Set(filteredInfo.map((l) => l.replace(/\s+/g, " ").trim()).filter(Boolean))];
  const molhoFirst = [
    ...uniqueInfo.filter((l) => /^Molho especial:/i.test(l)),
    ...uniqueInfo.filter((l) => /^Molho:/i.test(l) && !/^Molho especial:/i.test(l)),
    ...uniqueInfo.filter((l) => !/^Molho/i.test(l)),
  ];

  return { addonLines, infoLines: molhoFirst };
}

/** Observação já organizada: cada linha sai como veio; adicionais, um por linha. */
function splitExactNotes(notes: string): { addonLines: string[]; infoLines: string[] } {
  const addonLines: string[] = [];
  const infoLines: string[] = [];
  let inCustomerText = false;
  for (const line of notes.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)) {
    if (/^Obs:/.test(line)) inCustomerText = true;
    if (!inCustomerText && line.startsWith("Adicionais:")) {
      const list = line.slice("Adicionais:".length).trim();
      addonLines.push(...list.split(/\s+-\s+/).filter(Boolean));
    } else {
      infoLines.push(line);
    }
  }
  return { addonLines, infoLines };
}

function renderItemNotesBlock(addonLines: string[], infoLines: string[]): string {
  const infoHtml = infoLines
    .map((line) => `<div class="item-note item-note--info">&gt; ${nowrapPriceSegments(line)}</div>`)
    .join("");
  const addonsHtml =
    addonLines.length > 0
      ? `<div class="item-note item-note--addons-label">Adicionais:</div>${addonLines
          .map(
            (line) =>
              `<div class="item-note item-note--addon">${nowrapPriceSegments(line)}</div>`
          )
          .join("")}`
      : "";
  return `${infoHtml}${addonsHtml}`;
}

/** HTML das observações de um item do cupom. */
export function itemNotesHtml(item: Pick<ReceiptItem, "name" | "notes" | "exactNotes">): string {
  const { addonLines, infoLines } = item.exactNotes
    ? splitExactNotes(item.notes || "")
    : normalizeItemNotes(item.notes, item.name);
  return renderItemNotesBlock(addonLines, infoLines);
}
