import { parseOrderNotes } from "./orderNotes";

/** Observações do pedido na tela: endereço e troco separados do que o cliente escreveu. */
export function OrderNotesView({ notes }: { notes?: string | null }) {
  if (!notes?.trim()) return null;

  const parsed = parseOrderNotes(notes);
  const box = "max-h-48 overflow-y-auto whitespace-pre-line break-words rounded-lg px-3 py-2 text-sm leading-relaxed";
  if (!parsed) return <p className={`${box} bg-secondary/70`}>{notes}</p>;

  const details: Array<[string, string | undefined]> = [
    ["Endereço", parsed.address],
    ["Complemento", parsed.complement],
    ["Troco para", parsed.changeFor],
  ];
  const shown = details.filter(([, value]) => value);

  return (
    <div className="space-y-2">
      {shown.length > 0 && (
        <div className={`${box} bg-secondary/70`}>
          {shown.map(([label, value]) => (
            <p key={label}>
              <strong className="font-semibold">{label}:</strong> {value}
            </p>
          ))}
        </div>
      )}
      {parsed.instructions && (
        <p className={`${box} bg-highlight/25`}>
          <strong className="font-semibold">Observação do pedido:</strong> {parsed.instructions}
        </p>
      )}
    </div>
  );
}
