export function formatBRL(cents: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(cents / 100);
}

export function centsToFloat(cents: number): number {
  return Math.round(cents) / 100;
}

export function normalizePhone(phone: string): string {
  return phone.replace(/\D/g, "");
}

export function formatPhone(phone: string): string {
  const digits = normalizePhone(phone);
  if (digits.length === 11) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
  }
  if (digits.length === 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return phone;
}

export const ORDER_STATUS_LABELS: Record<string, string> = {
  NEW: "Novo",
  PREPARING: "Em preparo",
  READY: "Pronto",
  OUT_FOR_DELIVERY: "Saiu para entrega",
  DELIVERED: "Entregue",
  CANCELED: "Cancelado",
};

export const ORDER_STATUS_COLORS: Record<string, string> = {
  NEW: "bg-red-100 text-red-700 border-red-200",
  PREPARING: "bg-amber-100 text-amber-800 border-amber-200",
  READY: "bg-teal-100 text-teal-800 border-teal-200",
  OUT_FOR_DELIVERY: "bg-blue-100 text-blue-800 border-blue-200",
  DELIVERED: "bg-emerald-100 text-emerald-800 border-emerald-200",
  CANCELED: "bg-zinc-100 text-zinc-600 border-zinc-200",
};

export const TAKEAT_SYNC_LABELS: Record<string, string> = {
  PENDING: "Pendente",
  SYNCED: "Enviado à Takeat",
  MOCK_SYNCED: "Simulado (Mock)",
  ERROR: "Erro no envio",
  SKIPPED: "Não enviado",
};
