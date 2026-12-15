/** Cor e texto do status do pedido. */
export function getStatusColor(status: string) {
  switch (status) {
    case "pending": return "border-transparent bg-warning/10 text-warning";
    case "preparing": return "border-transparent bg-info/10 text-info";
    case "ready": return "border-transparent bg-success text-success-foreground";
    case "completed": return "border-transparent bg-success/10 text-success";
    case "cancelled": return "border-transparent bg-destructive/10 text-destructive";
    default: return "border-transparent bg-muted text-muted-foreground";
  }
}

export function getStatusText(status: string) {
  switch (status) {
    case "pending": return "Pendente";
    case "preparing": return "Preparando";
    case "ready": return "Pronto";
    case "completed": return "Concluído";
    case "cancelled": return "Cancelado";
    default: return status;
  }
}
