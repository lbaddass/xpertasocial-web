export class OrderRequestError extends Error {
  constructor(readonly status: number, readonly code: string) { super(code); this.name = "OrderRequestError"; }
}

export function publicError(error: unknown): { status: number; body: { error: string } } {
  if (error instanceof OrderRequestError) return { status: error.status, body: { error: error.code } };
  return { status: 503, body: { error: "service_unavailable" } };
}
