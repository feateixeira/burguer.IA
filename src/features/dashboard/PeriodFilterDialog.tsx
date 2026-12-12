import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export interface DateRange {
  start: string; // AAAA-MM-DD
  end: string;
}

const todayISO = () => {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

/** Escolha de período (um dia ou intervalo) para os números do Dashboard. */
export function PeriodFilterDialog({
  open,
  onOpenChange,
  initial,
  onApply,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initial: DateRange | null;
  onApply: (range: DateRange) => void;
}) {
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");

  useEffect(() => {
    if (!open) return;
    setStart(initial?.start ?? todayISO());
    setEnd(initial?.end ?? "");
  }, [open, initial]);

  const finalEnd = end || start;
  const invalid = !start || finalEnd < start;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Filtrar por período</DialogTitle>
          <DialogDescription>Escolha um dia ou um intervalo. Deixe "Até" vazio para ver um dia só.</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="period-start">De</Label>
            <Input id="period-start" type="date" value={start} max={todayISO()} onChange={(e) => setStart(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="period-end">Até</Label>
            <Input id="period-end" type="date" value={end} min={start || undefined} max={todayISO()} onChange={(e) => setEnd(e.target.value)} />
          </div>
        </div>
        {invalid && start && <p className="text-sm text-destructive">A data final não pode ser antes da inicial.</p>}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button
            disabled={invalid}
            onClick={() => {
              onApply({ start, end: finalEnd });
              onOpenChange(false);
            }}
          >
            Aplicar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
