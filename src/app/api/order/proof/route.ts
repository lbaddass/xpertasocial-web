import { errorResponse, jsonResponse, getOrderToken, requireCheckoutRuntime, verifyPostOrigin, idempotencyStart, idempotencyComplete, readRequestBodyLimited } from "@/lib/orders/http";
import { sha256Hex, constantTimeEqual, hexToBytes } from "@/lib/orders/crypto";
import { verifyTurnstile } from "@/lib/orders/turnstile";
import { createProofKey, MAX_PROOF_REQUEST_BYTES, validateProofFile } from "@/lib/orders/proofs";
import { OrderRequestError } from "@/lib/orders/errors";
import { toPublicOrderDto } from "@/lib/orders/dto";
import { enforceOrderRateLimit } from "@/lib/orders/adapters/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<Response> {
  try {
    const { runtime: services, env } = requireCheckoutRuntime();
    verifyPostOrigin(request, env.CHECKOUT_ORIGINS);
    await enforceOrderRateLimit(request, env, "proof");
    const declaredLength = Number(request.headers.get("content-length") ?? 0);
    if (declaredLength > MAX_PROOF_REQUEST_BYTES) throw new OrderRequestError(413, "request_too_large");
    const token = getOrderToken(request);
    const body = await readRequestBodyLimited(request, MAX_PROOF_REQUEST_BYTES);
    const form = await new Request(request.url, { method: "POST", headers: request.headers, body: body.buffer as ArrayBuffer }).formData();
    const turnstileToken = String(form.get("turnstileToken") ?? "");
    const file = form.get("file");
    if (!(file instanceof File)) throw new OrderRequestError(422, "invalid_request");
    await verifyTurnstile(turnstileToken, env.TURNSTILE_SECRET_KEY, request.headers.get("cf-connecting-ip") ?? undefined);
    const validated = await validateProofFile(file);
    const tokenHash = await sha256Hex(token);
    const order = await services.store.getByTokenHash(tokenHash);
    if (!order || !constantTimeEqual(hexToBytes(order.tokenHash), hexToBytes(tokenHash))) throw new OrderRequestError(404, "order_not_found");
    const idem = await idempotencyStart(request, services, { action: "upload_proof", orderCode: order.code, size: file.size, mediaType: validated.mediaType, digest: await sha256Hex(validated.bytes) });
    if (idem.cached) return jsonResponse(JSON.parse(idem.cached));
    if (order.status !== "esperando_pago") throw new OrderRequestError(409, "proof_not_allowed");
    const storageKey = createProofKey();
    await services.proofs.put(storageKey, validated.bytes, validated.mediaType);
    try {
      const updated = await services.store.attachProof(order.id, { key: storageKey, mediaType: validated.mediaType, size: file.size }, new Date().toISOString());
      const dto = toPublicOrderDto(updated, env);
      await idempotencyComplete(services, idem.key, JSON.stringify(dto));
      return jsonResponse(dto, 201);
    } catch (error) {
      await services.proofs.delete(storageKey);
      throw error;
    }
  } catch (error) {
    return errorResponse(error);
  }
}
