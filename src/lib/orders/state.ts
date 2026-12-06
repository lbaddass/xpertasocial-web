import type { OrderStatus } from "./types";

const transitions: Record<OrderStatus, readonly OrderStatus[]> = {
  solicitud: ["cotizacion_enviada", "cancelado", "vencido"],
  cotizacion_enviada: ["esperando_pago", "cancelado", "vencido"],
  esperando_pago: ["comprobante_recibido", "pagado", "cancelado", "vencido"],
  comprobante_recibido: ["pagado", "esperando_pago", "cancelado", "vencido"],
  pagado: ["onboarding", "cancelado"],
  onboarding: ["activo", "cancelado"],
  activo: ["completado", "cancelado"],
  completado: [],
  vencido: [],
  cancelado: [],
};

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return transitions[from].includes(to);
}

export function assertTransition(from: OrderStatus, to: OrderStatus): void {
  if (!canTransition(from, to)) throw new InvalidOrderTransitionError(from, to);
}

export class InvalidOrderTransitionError extends Error {
  constructor(readonly from: OrderStatus, readonly to: OrderStatus) {
    super(`Invalid order transition: ${from} -> ${to}`);
    this.name = "InvalidOrderTransitionError";
  }
}
