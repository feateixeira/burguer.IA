import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { isFromNaBrasaSite } from "@/lib/tenant";
import { printReceipt } from "@/utils/receiptPrinter";
import { printReceiptNaBrasa } from "@/utils/receiptPrinterNaBrasa";
import { isReceiptDrinkItemName, sanitizeReceiptNotesForItem, stripRedundantOpcaoFromNotes } from "@/utils/receiptItemNotes";
import { resolveOrderItemDisplayName } from "@/utils/orderItemDisplay";
import type { ReceiptItem } from "@/utils/receiptHtml";
import { changeToReturn, parseOrderNotes } from "./orderNotes";
import {
  extractDeliveryAddressForReceipt,
  receiptCustomerNameOnly,
  removeDuplicateReceiptInfo,
} from "./receiptText";
import type { Order } from "./types";

export interface ReceiptEstablishment {
  name?: string | null;
  address?: string | null;
  phone?: string | null;
}

const ORDER_ITEMS_SELECT = "*, products (name, categories(name))";

async function fetchOrderItems(orderId: string): Promise<Order["order_items"]> {
  const { data } = await supabase.from("order_items").select(ORDER_ITEMS_SELECT).eq("order_id", orderId);
  return (data || []) as Order["order_items"];
}

/** Item gravado pelo site: nome e observações já vêm prontos, uma informação por linha. */
function isSiteItem(item: { customizations?: unknown }): boolean {
  return !!(item.customizations as { site_item_name?: string } | null | undefined)?.site_item_name?.trim();
}

/** Monta o cupom do pedido e manda imprimir (cupom do site Na Brasa tem layout próprio). */
export async function printOrderReceipt(order: Order, establishment: ReceiptEstablishment | null) {
  let items: ReceiptItem[] = [];
  // null só em pedido antigo, com a mensagem do WhatsApp inteira em notes (tratada por texto abaixo).
  const orderNotes = parseOrderNotes(order.notes);

  const extractTrioInfo = (notesText: string): string | null => {
    if (!notesText) return null;
    const trioRegex = /Trio\s*:\s*([^\n\[\]]+?)(?:\n|$|\[|Subtotal|Total|Forma|Cliente|Endereço)/i;
    let match = notesText.match(trioRegex);
    
    if (!match) {
      const textWithoutBrackets = notesText.replace(/\[([^\]]+)\]/g, '');
      match = textWithoutBrackets.match(/Trio\s*:\s*([^\n]+)/i);
    }
    
    if (!match) {
      const lines = notesText.split('\n');
      for (const line of lines) {
        const lineMatch = line.match(/Trio\s*:\s*(.+)/i);
        if (lineMatch && lineMatch[1]) {
          match = lineMatch;
          break;
        }
      }
    }
    
    if (match && match[1]) {
      let trioText = match[1].trim();
      trioText = trioText.replace(/\s+/g, ' ').trim();
      trioText = trioText.replace(/[^\w\s+\-:áàâãéêíóôõúçÁÀÂÃÉÊÍÓÔÕÚÇ]/g, '').trim();
      if (trioText.length > 0) {
        return trioText;
      }
    }
    return null;
  };
  
  // PRIORIDADE 1: Itens do notes usando colchetes [ ] (pedidos antigos)
  if (order.notes && !orderNotes) {
    const parsed: Array<{ name: string; quantity: number; unitPrice: number; totalPrice: number; notes?: string }> = [];
    const parsePrice = (raw: string) => {
      const s = raw.trim();
      if (s.includes(',')) {
        return parseFloat(s.replace(/\./g, '').replace(',', '.')) || 0;
      }
      return parseFloat(s) || 0;
    };
    
    const bracketRegex = /\[([^\]]+)\]/g;
    const text = order.notes;
    let match;
    const originalItemTexts: Map<number, string> = new Map();
    let itemIndex = 0;
    
    const itemTrios: Map<number, string> = new Map();
    let tempMatch;
    let tempIndex = 0;
    const tempRegex = /\[([^\]]+)\]/g;
    
    while ((tempMatch = tempRegex.exec(text)) !== null) {
      const itemText = tempMatch[1].trim();
      if (itemText) {
        const trioInNameMatch = itemText.match(/\+\s*Trio\s*\(([^)]+)\)/i);
        if (trioInNameMatch && trioInNameMatch[1]) {
          let trioText = trioInNameMatch[1].trim();
          trioText = trioText.replace(/\s+/g, ' ').trim();
          if (trioText.length > 0) {
            itemTrios.set(tempIndex, trioText);
          }
        } else {
          if (!itemText.toLowerCase().includes('+ trio')) {
            const trioMatch = itemText.match(/Trio\s*:\s*([^\n\[\]]+)/i);
            if (trioMatch && trioMatch[1]) {
              let trioText = trioMatch[1].trim();
              trioText = trioText.replace(/\s+/g, ' ').trim();
              if (trioText.length > 0) {
                itemTrios.set(tempIndex, trioText);
              }
            }
          }
        }
      }
      tempIndex++;
    }
    
    while ((match = bracketRegex.exec(text)) !== null) {
      const itemText = match[1].trim();
      
      if (!itemText) continue;
      originalItemTexts.set(itemIndex, itemText);
      
      const qtyMatch = itemText.match(/^(\d+)x\s+/i);
      if (!qtyMatch) continue;
      
      const qty = parseInt(qtyMatch[1], 10) || 1;
      if (qty <= 0 || qty > 1000) continue;
      
      let remainingText = itemText.replace(/^\d+x\s+/i, '').trim();
      
      const priceMatch = remainingText.match(/R\$\s*([\d.,]+)/i);
      if (!priceMatch) continue;
      
      const total = parsePrice(priceMatch[1]);
      if (total <= 0) continue;
      
      const unit = total / qty;
      
      remainingText = remainingText.replace(/R\$\s*[\d.,]+\s*/i, '').trim();
      
      const notesKeywords = ['Obs:', 'Observação:', 'Molhos:', 'Molho:'];
      let firstNotesIndex = -1;
      
      for (const keyword of notesKeywords) {
        const index = remainingText.toLowerCase().indexOf(keyword.toLowerCase());
        if (index !== -1 && (firstNotesIndex === -1 || index < firstNotesIndex)) {
          firstNotesIndex = index;
        }
      }
      
      let name = remainingText;
      let notes: string | undefined = undefined;
      
      const originalRemainingText = remainingText;
      const hasTrioInName = originalRemainingText.toLowerCase().includes('+ trio') || originalRemainingText.toLowerCase().includes('+trio');
      
      if (firstNotesIndex !== -1) {
        name = remainingText.substring(0, firstNotesIndex).trim();
        name = name.replace(/\s*\+\s*Trio\s*\([^)]+\)\s*/gi, '').trim();
        name = name.replace(/\s*\+\s*Trio\s*/gi, '').trim();
        name = name.replace(/\s*\([^)]*(trio|batata|coca|guaraná|pequena|grande|refrigerante|bebida)[^)]*\)/gi, '').trim();
        name = name.replace(/\s*[-]?\s*Trio\s*:\s*[^\n]*/gi, '').trim();
        
        const notesText = remainingText.substring(firstNotesIndex).trim();
        name = name.replace(/-\s*$/, '').trim();
        notes = notesText.replace(/\s+/g, ' ').trim();
        
        notes = notes.replace(/^(Obs:\s*)+/i, 'Obs: ');
        notes = notes.replace(/(Obs:\s*){2,}/gi, 'Obs: ');
        
        if (notes.match(/^Obs:\s+(Molhos?|Observação|Obs):\s*/i)) {
          notes = notes.replace(/^Obs:\s+/i, '').trim();
          const afterMarker = notes.replace(/^(Molhos?|Observação|Obs):\s*/i, '').trim();
          if (!afterMarker || afterMarker.length < 1) {
            notes = undefined;
          }
        }
        
        if (notes && notes.match(/^Obs:\s*$/i)) {
          notes = undefined;
        }
        
        if (!notes || notes.length < 2) {
          notes = undefined;
        }
      } else {
        name = remainingText.replace(/\s*\+\s*Trio\s*\([^)]+\)\s*/gi, '').trim();
        name = name.replace(/\s*\+\s*Trio\s*/gi, '').trim();
        name = name.replace(/\s*\([^)]*trio[^)]*\)/gi, '').trim();
        name = name.replace(/\s*\([^)]*batata[^)]*\)/gi, '').trim();
        name = name.replace(/\s*[-]?\s*Trio\s*:\s*[^\n]*/gi, '').trim();
        name = name.replace(/-\s*$/, '').trim();
      }
      
      if (!name || name.length < 2) continue;
      
      if (notes) {
        notes = notes.replace(/^\*\s*/, '').replace(/\s*\*$/, '').trim();
        
        const itemNameLower = name.toLowerCase();
        const isAccompaniment = itemNameLower.includes('batata') || 
                                itemNameLower.includes('frango no pote') ||
                                itemNameLower.includes('frango pote') ||
                                itemNameLower.includes('acompanhamento');
        const isDrink = isReceiptDrinkItemName(name);
        
        if (isAccompaniment || isDrink) {
          notes = stripRedundantOpcaoFromNotes(name, notes);
          notes = notes.replace(/Molhos?\s*:\s*/gi, "").trim();
          notes = notes.replace(/^Obs:\s*Molhos?\s*:\s*/i, "Obs: ").trim();
          notes = notes.split("\n")
            .map((line) => line.trim())
            .filter(Boolean)
            .join("\n")
            .trim();
        }
        
        notes = notes.replace(/^(Obs:\s*)+/i, 'Obs: ');
        notes = notes.replace(/(Obs:\s*){2,}/gi, 'Obs: ');
        
        if (notes.match(/^Obs:\s+(Molhos?|Observação|Obs|Opção):\s*/i)) {
          notes = notes.replace(/^Obs:\s+/i, '').trim();
        }
        
        if (notes.match(/^Obs:\s*$/i) || notes.match(/^Obs:\s+(Molhos?|Observação|Obs|Opção):\s*$/i)) {
          notes = undefined;
        } else if (notes) {
          notes = removeDuplicateReceiptInfo(notes) || undefined;
          if (notes && notes.match(/^Obs:\s*$/i)) {
            notes = undefined;
          }
        }
      }
      
      if (notes) {
        const notesLines = notes.split('\n');
        const cleanedLines = notesLines.filter(line => !line.trim().toLowerCase().startsWith('trio:'));
        notes = cleanedLines.join('\n').trim();
        notes = notes.replace(/\n\s*\n+/g, '\n').trim();
        if (!notes || notes.length < 2) {
          notes = undefined;
        }
      }
      
      if (hasTrioInName) {
        let itemTrio: string | null = null;
        if (itemTrios.has(itemIndex)) {
          itemTrio = itemTrios.get(itemIndex) || null;
        } else {
          const trioInNameMatch = originalRemainingText.match(/\+\s*Trio\s*\(([^)]+)\)/i);
          if (trioInNameMatch && trioInNameMatch[1]) {
            itemTrio = trioInNameMatch[1].trim();
            itemTrio = itemTrio.replace(/\s+/g, ' ').trim();
          }
        }
        
        if (itemTrio) {
          const notesLower = (notes || '').toLowerCase();
          const itemTrioLower = itemTrio.toLowerCase();
          const hasTrioAlready = notesLower.includes(`trio: ${itemTrioLower}`) || 
                                 notesLower.includes(`trio:${itemTrioLower}`);
          
          if (!hasTrioAlready) {
            const trioNote = `Trio: ${itemTrio}`;
            if (notes) {
              notes = `${trioNote}\n\n${notes}`;
            } else {
              notes = trioNote;
            }
          }
        }
      }
      
      parsed.push({ 
        name, 
        quantity: qty, 
        unitPrice: unit, 
        totalPrice: total, 
        notes: sanitizeReceiptNotesForItem(name, notes) 
      });
      
      itemIndex++;
    }
    
    items = parsed;
    
    if (items.length === 0) {
      const lines = order.notes.split('\n').map(l => l.trim()).filter(Boolean);
      
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const clean = line.replace(/^\*/g,'').replace(/\*$/g,'');
        
        let m = clean.match(/^(\d+)x\s+(.+?)\s*-\s*R\$\s*([\d,.]+)\s*(.*)$/i);
        if (!m) {
          m = clean.match(/^(\d+)x\s+(.+?)\s+R\$\s*([\d,.]+)\s*(.*)$/i);
        }
        
        if (m) {
          const qty = parseInt(m[1], 10) || 1;
          if (qty <= 0 || qty > 1000) continue;
          
          let name = m[2].replace(/\*/g,'').trim();
          name = name.replace(/\s*(Sem molho|Molhos?:.*|Obs:.*)$/i, '').trim();
          
          if (!name || name.length < 2) continue;
          
          const total = parsePrice(m[3]);
          if (total <= 0) continue;
          
          const unit = total / qty;
          let notes = (m[4] || '').trim();
          
          if (notes) {
            notes = notes.replace(/^(Obs:\s*)+/i, 'Obs: ');
            notes = notes.replace(/(Obs:\s*){2,}/gi, 'Obs: ');
            if (notes.match(/^Obs:\s*$/i)) {
              notes = undefined;
            } else {
              notes = removeDuplicateReceiptInfo(notes) || undefined;
            }
          }
          
          parsed.push({ 
            name, 
            quantity: qty, 
            unitPrice: unit, 
            totalPrice: total, 
            notes: notes || undefined 
          });
        }
      }
      
      if (parsed.length > 0) {
        items = parsed;
      }
    }
  }
  
  // Pedidos atualizados via .select() sem join costumam vir sem order_items — buscar para o cupom
  let orderItemsForPrint = order.order_items;
  if ((!orderItemsForPrint || orderItemsForPrint.length === 0) && order.id) {
    orderItemsForPrint = await fetchOrderItems(order.id);
    // O aviso do pedido pode chegar um instante antes dos itens: espera e busca de novo.
    if (!orderItemsForPrint?.length) {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      orderItemsForPrint = await fetchOrderItems(order.id);
    }
  }

  // PRIORIDADE 2: Itens do banco de dados (order_items)
  if (items.length === 0 && orderItemsForPrint && orderItemsForPrint.length > 0) {
    const trioInfo = extractTrioInfo(order.notes || '');
    
    items = (orderItemsForPrint || []).flatMap((item): ReceiptItem[] => {
      const itemName = resolveOrderItemDisplayName(item);
      if (orderNotes && isSiteItem(item)) {
        return [{
          name: itemName,
          quantity: item.quantity,
          unitPrice: item.unit_price,
          totalPrice: item.total_price,
          notes: item.notes || undefined,
          exactNotes: true,
        }];
      }
      const itemNameLower = itemName.toLowerCase();
      
      const isAccompaniment = itemNameLower.includes('batata') || 
                             itemNameLower.includes('frango no pote') ||
                             itemNameLower.includes('frango pote') ||
                             itemNameLower.includes('acompanhamento') ||
                             itemNameLower.includes('cebolas empanadas') ||
                             itemNameLower.includes('mini chickens') ||
                             itemNameLower.includes('fritas');
      const hasTrioInName = itemNameLower.includes('+ trio') || itemNameLower.includes('+trio');
      
      const cleanName = hasTrioInName 
        ? itemName.replace(/\s*\+\s*Trio\s*/gi, '').trim()
        : itemName;
      
      let finalNotes = item.notes ? removeDuplicateReceiptInfo(item.notes) || undefined : undefined;

      // Adicionar hífen para Molhos para melhor visibilidade
      if (finalNotes && finalNotes.includes('Molhos:')) {
        finalNotes = finalNotes.replace('Molhos:', '-Molhos:');
      }

      // Extrair e garantir linha de Trio/Bebida para impressão (itens transformados em trio ou combo Na Brasa)
      let trioLineForItem: string | null = null;
      if (finalNotes) {
        const bebidaMatch = finalNotes.match(/(?:Combo\s*-\s*)?Bebida\s*:\s*([^\n|]+)/i);
        if (bebidaMatch && bebidaMatch[1]) {
          trioLineForItem = `- Trio: ${bebidaMatch[1].trim()}`;
          finalNotes = finalNotes.replace(/(?:Combo\s*-\s*)?Bebida\s*:\s*[^\n|]+/i, '').trim().replace(/\n\s*\n+/g, '\n').trim();
        } else {
          const trioMatch = finalNotes.match(/Trio\s*:\s*([^\n\[\]]+)/i);
          if (trioMatch && trioMatch[1]) {
            trioLineForItem = `- Trio: ${trioMatch[1].trim()}`;
            finalNotes = finalNotes.replace(/Trio\s*:\s*[^\n\[\]]+/i, '').trim().replace(/\n\s*\n+/g, '\n').trim();
          }
        }
      }
      if (!trioLineForItem && hasTrioInName && trioInfo) {
        trioLineForItem = `- Trio: ${trioInfo}`;
      }
      
      try {
        const customizations = item.customizations as any;
        if (customizations && customizations.addons && Array.isArray(customizations.addons)) {
          const addons = customizations.addons;
          const addonsLines = addons.map((a: any) => {
            const qty = a.quantity || 1;
            const price = a.price || 0;
            const totalAddonPrice = price * qty;
            return `-${qty}x ${a.name} (R$${totalAddonPrice.toFixed(2).replace('.', ',')})`;
          });
          
          if (addonsLines.length > 0) {
            // Formatar adicionais com cada item em uma linha separada
            const addonsText = `Adicionais:\n${addonsLines.join('\n')}`;
            if (finalNotes) {
              if (!finalNotes.includes('Adicionais:')) {
                finalNotes = `${finalNotes}\n\n${addonsText}`;
              }
            } else {
              finalNotes = addonsText;
            }
          }
        }
      } catch (e) {
        // Erro silencioso
      }
      
      if ((isAccompaniment || isReceiptDrinkItemName(cleanName)) && finalNotes) {
        finalNotes = stripRedundantOpcaoFromNotes(cleanName, finalNotes);
        finalNotes = finalNotes.replace(/Molhos?\s*:\s*/gi, "").trim();
        finalNotes = finalNotes.replace(/^Obs:\s*Molhos?\s*:\s*/i, "Obs: ").trim();
        if (finalNotes.match(/^Obs:\s*$/i)) {
          finalNotes = undefined;
        }
      }
      
      if (trioLineForItem) {
        const notesLower = (finalNotes || '').toLowerCase();
        const trioLower = trioLineForItem.toLowerCase();
        const alreadyHasTrio = notesLower.includes('trio:') || notesLower.includes('bebida:');
        if (!alreadyHasTrio || !notesLower.includes(trioLower.slice(0, 15))) {
          if (finalNotes) {
            finalNotes = `${trioLineForItem}\n\n${finalNotes}`;
          } else {
            finalNotes = trioLineForItem;
          }
        }
      } else if (hasTrioInName && trioInfo) {
        const trioNote = `- Trio: ${trioInfo}`;
        if (finalNotes) {
          finalNotes = `${trioNote}\n\n${finalNotes}`;
        } else {
          finalNotes = trioNote;
        }
      }
      
      return [{
        name: cleanName,
        quantity: item.quantity,
        unitPrice: item.unit_price,
        totalPrice: item.total_price,
        notes: sanitizeReceiptNotesForItem(cleanName, finalNotes),
      }];
    });
  }

  if (items.length === 0) {
    items = [{ name: 'Pedido Online', quantity: 1, unitPrice: order.total_amount, totalPrice: order.total_amount, notes: order.notes }];
  }

  // Só pedidos antigos: casa pelo nome, então não serve para itens repetidos com observações diferentes.
  if (!orderNotes && items.some(item => !item.notes) && orderItemsForPrint) {
    const itemsMap = new Map(items.map(item => [item.name.toLowerCase(), item]));
    orderItemsForPrint.forEach(orderItem => {
      const itemName = resolveOrderItemDisplayName(orderItem).toLowerCase();
      const existingItem = itemsMap.get(itemName);
      if (existingItem && !existingItem.notes && orderItem.notes) {
        let cleanedNotes = orderItem.notes.trim();
        cleanedNotes = cleanedNotes.replace(/^(Obs:\s*)+/i, 'Obs: ');
        cleanedNotes = cleanedNotes.replace(/(Obs:\s*){2,}/gi, 'Obs: ');
        if (!cleanedNotes.match(/^Obs:\s*$/i)) {
          cleanedNotes = removeDuplicateReceiptInfo(cleanedNotes) || '';
          if (cleanedNotes) {
            existingItem.notes = cleanedNotes;
          }
        }
      }
    });
  }
  
  items = items.map(item => {
    if (item.exactNotes) return item;
    if (item.notes) {
      let cleanedNotes = item.notes.trim();
      const itemNameLower = item.name.toLowerCase();
      const isAccompaniment = itemNameLower.includes('batata') || 
                              itemNameLower.includes('fritas') ||
                              itemNameLower.includes('frango no pote') ||
                              itemNameLower.includes('frango pote') ||
                              itemNameLower.includes('cebola') ||
                              itemNameLower.includes('mini chickens') ||
                              itemNameLower.includes('acompanhamento');
      const isDrink = isReceiptDrinkItemName(item.name);
      
      if (isAccompaniment || isDrink) {
        cleanedNotes = stripRedundantOpcaoFromNotes(item.name, cleanedNotes);
        cleanedNotes = cleanedNotes.replace(/Molhos?\s*:\s*/gi, "").trim();
        cleanedNotes = cleanedNotes.replace(/^Obs:\s*Molhos?\s*:\s*/i, "Obs: ").trim();
        cleanedNotes = cleanedNotes
          .split("\n")
          .map((line) => line.trim())
          .filter(Boolean)
          .join("\n")
          .trim();
      }
      
      cleanedNotes = cleanedNotes.replace(/^(Obs:\s*)+/i, 'Obs: ');
      cleanedNotes = cleanedNotes.replace(/(Obs:\s*){2,}/gi, 'Obs: ');
      
      if (cleanedNotes.match(/^Obs:\s+(Molhos?|Observação):/i)) {
        cleanedNotes = cleanedNotes.replace(/^Obs:\s+/i, '').trim();
      }
      
      if (cleanedNotes.match(/^Obs:\s*$/i)) {
        cleanedNotes = '';
      } else {
        cleanedNotes = removeDuplicateReceiptInfo(cleanedNotes) || '';
      }
      
      const sanitized = sanitizeReceiptNotesForItem(item.name, cleanedNotes);
      return { ...item, notes: sanitized };
    }
    return {
      ...item,
      notes: sanitizeReceiptNotesForItem(item.name, item.notes),
    };
  });

  if (items.length === 0) {
    toast.error("Pedido sem itens para imprimir");
    return;
  }

  const customerAddressForReceipt = orderNotes
    ? [orderNotes.address, orderNotes.complement].filter(Boolean).join(", ") || undefined
    : extractDeliveryAddressForReceipt(order.order_type, order.notes);

  // Nome no cupom: só o nome (endereço vai em bloco separado; evita duplicar site Na Brasa + cardápio)
  let customerDisplay = receiptCustomerNameOnly(order.customer_name, customerAddressForReceipt);
  let generalInstructions: string | undefined = undefined;

  if (order.order_type === 'takeout') {
    customerDisplay = `${customerDisplay} - Embalar pra levar`.trim();
  } else if (order.order_type === 'dine_in') {
    customerDisplay = `${customerDisplay} - Comer aqui`.trim();
  }
  
  // Observação geral: sai como o cliente escreveu. A limpeza por texto é só dos pedidos antigos.
  if (orderNotes) {
    generalInstructions = orderNotes.instructions;
  } else if (order.notes) {
    const text = order.notes.replace(/\*/g, '');
    
    let textWithoutTrio = text;
    textWithoutTrio = textWithoutTrio.replace(/^Trio\s*:\s*[^\n]+/gmi, '');
    textWithoutTrio = textWithoutTrio.replace(/\nTrio\s*:\s*[^\n]+/gmi, '');
    
    let textWithoutServiceType = textWithoutTrio;
    // Remove termos de serviço do corpo do texto para não duplicar, já que agora está no título
    textWithoutServiceType = textWithoutServiceType
      .replace(/comer\s+no\s+local/gi, '')
      .replace(/comer\s+no\s+estabelecimento/gi, '')
      .replace(/embalar\s+(para|pra)\s+levar/gi, '')
      .replace(/\bembalar\b/gi, '')
      .replace(/\bpara\s+levar\b/gi, '')
      .replace(/\bpra\s+levar\b/gi, '')
      .replace(/Forma\s+de\s+consumo[\/:]?\s*embalagem[:\s]*/gi, '')
      .replace(/Forma\s+de\s+embalagem[:\s]*/gi, '')
      .replace(/Forma\s+de\s+consumo[:\s]*/gi, '')
      .replace(/consumo[\/:]?\s*embalagem[:\s]*/gi, '')
      .trim();
    
    const instructionsMatch = textWithoutServiceType.match(/Instruções\s+do\s+Pedido:\s*([\s\S]*?)(?:\n\n|$)/i);
    if (instructionsMatch && instructionsMatch[1]) {
      let rawInstructions = instructionsMatch[1].trim();
      
      rawInstructions = rawInstructions
        .replace(/\(?\d{2}\)?\s*\d{4,5}[-\s]?\d{4}/g, '')
        .replace(/\b\d{10,11}\b/g, '')
        .replace(/(Tel|Telefone|Fone|Phone)[:\s]*\(?\d{2}\)?\s*\d{4,5}[-\s]?\d{4}/gi, '')
        .replace(/(Tel|Telefone|Fone|Phone)[:\s]*\d{10,11}/gi, '')
        .replace(/^(Telefone|Tel|Fone|Phone)[:\s]*$/gmi, '')
        .replace(/\n(Telefone|Tel|Fone|Phone)[:\s]*$/gmi, '')
        .replace(/\n(Telefone|Tel|Fone|Phone)[:\s]*\n/gmi, '\n')
        .trim();
      
      rawInstructions = rawInstructions.replace(/Trio\s*:\s*[^\n]+/gi, '').trim();
      rawInstructions = rawInstructions.replace(/Resumo[:\s]*[\d\s]*x\s*(hamburgueres?|acompanhamentos?|bebidas?)[\s,]*[\d\s]*x\s*(hamburgueres?|acompanhamentos?|bebidas?)?[\s,]*[\d\s]*x\s*(hamburgueres?|acompanhamentos?|bebidas?)?/gi, '').trim();
      rawInstructions = rawInstructions.replace(/^\s*Resumo[:\s]*.*$/gmi, '').trim();
      
      rawInstructions = rawInstructions
        .replace(/comer\s+no\s+local/gi, '')
        .replace(/comer\s+no\s+estabelecimento/gi, '')
        .replace(/embalar\s+(para|pra)\s+levar/gi, '')
        .replace(/\bembalar\b/gi, '')
        .replace(/\bpara\s+levar\b/gi, '')
        .replace(/\bpra\s+levar\b/gi, '')
        .replace(/Forma\s+de\s+consumo[\/:]?\s*embalagem[:\s]*/gi, '')
        .replace(/Forma\s+de\s+embalagem[:\s]*/gi, '')
        .replace(/Forma\s+de\s+consumo[:\s]*/gi, '')
        .replace(/consumo[\/:]?\s*embalagem[:\s]*/gi, '')
        .replace(/^\s*comer\s+no\s+local\s*$/gmi, '')
        .replace(/^\s*embalar\s+(para|pra)\s+levar\s*$/gmi, '')
        .replace(/^\s*Forma\s+de\s+consumo[\/:]?\s*embalagem[:\s]*\s*$/gmi, '')
        .replace(/^\s*Forma\s+de\s+embalagem[:\s]*\s*$/gmi, '')
        .replace(/\n\s*\n+/g, '\n')
        .replace(/^\s+|\s+$/gm, '')
        .trim();
      
      const hasRealContent = rawInstructions && 
                            rawInstructions.length > 3 && 
                            !rawInstructions.match(/^(Telefone|Tel|Fone|Phone)[:\s]*$/i) &&
                            rawInstructions.replace(/\s/g, '').length > 0;
      
      if (hasRealContent) {
        generalInstructions = removeDuplicateReceiptInfo(rawInstructions) || undefined;
      } else {
        generalInstructions = undefined;
      }
    } else {
      let cleanedText = textWithoutServiceType
        .replace(/\(?\d{2}\)?\s*\d{4,5}[-\s]?\d{4}/g, '')
        .replace(/\b\d{10,11}\b/g, '')
        .replace(/(Tel|Telefone|Fone|Phone)[:\s]*\(?\d{2}\)?\s*\d{4,5}[-\s]?\d{4}/gi, '')
        .replace(/(Tel|Telefone|Fone|Phone)[:\s]*\d{10,11}/gi, '')
        .replace(/^(Telefone|Tel|Fone|Phone)[:\s]*$/gmi, '')
        .replace(/\n(Telefone|Tel|Fone|Phone)[:\s]*$/gmi, '')
        .replace(/\n(Telefone|Tel|Fone|Phone)[:\s]*\n/gmi, '\n')
        .replace(/\[[^\]]+\]/g, '')
        .replace(/^Pedido\s+Na\s+Brasa[:\s]*/gmi, '')
        .replace(/Subtotal[:\s]*R\$\s*[\d.,\s]+/gi, '')
        .replace(/Taxa\s+de\s+entrega[:\s]*R\$\s*[\d.,\s]+/gi, '')
        .replace(/Total[:\s]*R\$\s*[\d.,\s]+/gi, '')
        .replace(/Forma\s+de\s+entrega[:\s]*[^\n]+/gi, '')
        .replace(/Cliente[:\s]*[^\n]+/gi, '')
        .replace(/Endereç[oa][:\s]*[^\n]+/gi, '')
        .replace(/Forma\s+de\s+pagamento[:\s]*[^\n]+/gi, '')
        .replace(/Resumo[:\s]*[\d\s]*x\s*(hamburgueres?|acompanhamentos?|bebidas?)[\s,]*[\d\s]*x\s*(hamburgueres?|acompanhamentos?|bebidas?)?[\s,]*[\d\s]*x\s*(hamburgueres?|acompanhamentos?|bebidas?)?/gi, '')
        .replace(/^\s*Resumo[:\s]*.*$/gmi, '')
        .replace(/comer\s+no\s+local/gi, '')
        .replace(/comer\s+no\s+estabelecimento/gi, '')
        .replace(/embalar\s+(para|pra)\s+levar/gi, '')
        .replace(/\bembalar\b/gi, '')
        .replace(/\bpara\s+levar\b/gi, '')
        .replace(/\bpra\s+levar\b/gi, '')
        .replace(/Forma\s+de\s+consumo[\/:]?\s*embalagem[:\s]*/gi, '')
        .replace(/Forma\s+de\s+embalagem[:\s]*/gi, '')
        .replace(/Forma\s+de\s+consumo[:\s]*/gi, '')
        .replace(/consumo[\/:]?\s*embalagem[:\s]*/gi, '')
        .replace(/^\s*comer\s+no\s+local\s*$/gmi, '')
        .replace(/^\s*embalar\s+(para|pra)\s+levar\s*$/gmi, '')
        .replace(/^\s*Forma\s+de\s+consumo[\/:]?\s*embalagem[:\s]*\s*$/gmi, '')
        .replace(/^\s*Forma\s+de\s+embalagem[:\s]*\s*$/gmi, '')
        .trim();
      
      cleanedText = cleanedText.replace(/\n\s*\n+/g, '\n').replace(/\s+/g, ' ').trim();
      
      const hasRealContent = cleanedText && 
                            cleanedText.length > 5 && 
                            !cleanedText.match(/^Trio\s*:/i) && 
                            !cleanedText.match(/^(comer|embalar|para\s+levar|pra\s+levar)/i) &&
                            !cleanedText.match(/^(Telefone|Tel|Fone|Phone)[:\s]*$/i) &&
                            cleanedText.replace(/\s/g, '').length > 0;
      
      if (hasRealContent) {
        generalInstructions = removeDuplicateReceiptInfo(cleanedText) || undefined;
      } else {
        generalInstructions = undefined;
      }
    }
  }

  const receiptData = {
    orderNumber: order.order_number,
    customerName: customerDisplay,
    customerPhone: order.customer_phone,
    customerAddress: customerAddressForReceipt,
    items,
    subtotal: order.subtotal,
    discountAmount: order.discount_amount || 0,
    deliveryFee: order.delivery_fee || 0,
    totalAmount: order.total_amount,
    establishmentName: establishment?.name || "",
    establishmentAddress: (establishment as any)?.address,
    establishmentPhone: (establishment as any)?.phone,
    paymentMethod: order.payment_method,
    paymentMethod2: order.payment_method_2,
    paymentAmount1: order.payment_amount_1,
    paymentAmount2: order.payment_amount_2,
    orderType: order.order_type || "delivery",
    generalInstructions: generalInstructions,
    changeFor: orderNotes?.changeFor,
    changeToReturn: changeToReturn(orderNotes?.changeFor, order.total_amount),
    createdAt: order.created_at
  };

  const printReceiptHandler = isFromNaBrasaSite(order) ? printReceiptNaBrasa : printReceipt;

  await printReceiptHandler(receiptData);
  toast.success("Pedido enviado para impressão");
}
