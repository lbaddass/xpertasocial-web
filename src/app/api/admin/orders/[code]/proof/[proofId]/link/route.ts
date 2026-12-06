import { requireAdmin } from "@/lib/auth";
import { getOrderRuntime, getRuntimeEnv } from "@/lib/orders/adapters/runtime-env";
import { ORDER_RESPONSE_HEADERS, jsonResponse } from "@/lib/orders/http";
import { signProofDownload } from "@/lib/orders/proofs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ code: string; proofId: string }> }): Promise<Response> {
  const denied = await requireAdmin();
  if (denied) return denied;
  const env = getRuntimeEnv();
  const secret = env.PROOF_SIGNING_SECRET;
  if (!secret) return jsonResponse({ error: "service_unavailable" }, 503);
  const runtime = getOrderRuntime(env);
  if (!runtime || env.NEXT_PUBLIC_CHECKOUT_ENABLED !== "true") return jsonResponse({ error: "not_found" }, 404);
  const { code, proofId } = await context.params;
  const order = await runtime.store.getByCode(code);
  const proof = order?.proofs.find((item) => item.id === proofId);
  if (!order || !proof) return jsonResponse({ error: "not_found" }, 404);
  const expires = Math.floor(Date.now() / 1000) + 300;
  const signature = await signProofDownload(proof.key, expires, secret);
  const url = new URL(`/api/admin/orders/${encodeURIComponent(code)}/proof/${encodeURIComponent(proofId)}`, request.url);
  url.searchParams.set("expires", String(expires));
  url.searchParams.set("signature", signature);
  return jsonResponse({ url: url.toString(), expiresAt: new Date(expires * 1000).toISOString() }, 200, ORDER_RESPONSE_HEADERS);
}
