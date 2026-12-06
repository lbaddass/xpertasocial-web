import { errorResponse, jsonResponse, getOrderToken, requireCheckoutRuntime } from "@/lib/orders/http";
import { sha256Hex, constantTimeEqual, hexToBytes } from "@/lib/orders/crypto";
import { toPublicOrderDto } from "@/lib/orders/dto";
import { OrderRequestError } from "@/lib/orders/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  try {
    const { runtime: services, env } = requireCheckoutRuntime();
    const token = getOrderToken(request);
    const tokenHash = await sha256Hex(token);
    const order = await services.store.getByTokenHash(tokenHash);
    const storedHash = order?.tokenHash ?? "0".repeat(64);
    if (!constantTimeEqual(hexToBytes(storedHash), hexToBytes(tokenHash)) || !order) throw new OrderRequestError(404, "order_not_found");
    return jsonResponse(toPublicOrderDto(order, env));
  } catch (error) {
    return errorResponse(error);
  }
}
