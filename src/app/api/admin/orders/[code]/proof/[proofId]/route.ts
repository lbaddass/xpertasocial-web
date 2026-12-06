import { requireAdmin } from "@/lib/auth";
import { getOrderRuntime, getRuntimeEnv } from "@/lib/orders/adapters/runtime-env";
import { ORDER_RESPONSE_HEADERS, jsonResponse } from "@/lib/orders/http";
import { verifyProofDownload } from "@/lib/orders/proofs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const extensionByType = { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png" } as const;

export async function GET(request: Request, context: { params: Promise<{ code: string; proofId: string }> }): Promise<Response> {
  const denied = await requireAdmin();
  if (denied) return denied;
  const env = getRuntimeEnv();
  const secret = env.PROOF_SIGNING_SECRET;
  const runtime = getOrderRuntime(env);
  if (!secret || !runtime || env.NEXT_PUBLIC_CHECKOUT_ENABLED !== "true") return jsonResponse({ error: "not_found" }, 404);
  const { code, proofId } = await context.params;
  const order = await runtime.store.getByCode(code);
  const proof = order?.proofs.find((item) => item.id === proofId);
  const url = new URL(request.url);
  const expires = Number(url.searchParams.get("expires"));
  const signature = url.searchParams.get("signature") ?? "";
  if (!order || !proof || !(await verifyProofDownload(proof.key, expires, signature, secret))) return jsonResponse({ error: "not_found" }, 404);
  const bytes = await runtime.proofs.get(proof.key);
  if (!bytes) return jsonResponse({ error: "not_found" }, 404);
  return new Response(bytes.buffer as ArrayBuffer, {
    status: 200,
    headers: {
      ...ORDER_RESPONSE_HEADERS,
      "Cache-Control": "private, no-store, max-age=0",
      "Content-Type": proof.mediaType,
      "Content-Length": String(bytes.byteLength),
      "Content-Disposition": `attachment; filename="${order.code}-${proof.id}.${extensionByType[proof.mediaType]}"`,
    },
  });
}
