/** Cor e texto do status do pedido. */
export function getStatusColor(status: string) {
  switch (status) {
    case "pending": return "bg-yellow-500";
    case "preparing": return "bg-blue-500";
    case "ready": return "bg-green-500";
    case "completed": return "bg-green-600";
    case "cancelled": return "bg-red-500";
    default: return "bg-gray-500";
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
