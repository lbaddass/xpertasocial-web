import { z } from "zod";

type Env = {
  TURNSTILE_MODE?: string;
  TURNSTILE_SECRET_KEY?: string;
  RESEND_MODE?: string;
  RESEND_API_KEY?: string;
  RESEND_FROM?: string;
  CORS_ORIGINS?: string;
};
type Send = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

const leadSchema = z.object({
  name: z.string().trim().min(1).max(120),
  company: z.string().trim().min(1).max(160),
  email: z.email().max(254),
  phone: z.string().max(32).optional().default(""),
  service: z.string().trim().min(1).max(80),
  message: z.string().max(2000).optional().default(""),
  consent: z.literal(true),
  website: z.string().max(200).optional().default(""),
  turnstileToken: z.string().min(1).max(200),
});

function corsHeaders(request: Request, env: Env): Headers {
  const origin = request.headers.get("origin");
  const allowed = new Set((env.CORS_ORIGINS || "").split(",").map((item) => item.trim()).filter(Boolean));
  const headers = new Headers({ "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "Vary": "Origin" });
  if (origin && allowed.has(origin)) headers.set("Access-Control-Allow-Origin", origin);
  headers.set("Access-Control-Allow-Methods", "POST, GET, OPTIONS");
  headers.set("Access-Control-Allow-Headers", "Content-Type");
  return headers;
}

function json(request: Request, env: Env, body: unknown, status = 200): Response {
  const headers = corsHeaders(request, env);
  headers.set("Content-Type", "application/json; charset=utf-8");
  return Response.json(body, { status, headers });
}

async function verifyTurnstile(token: string, env: Env, send: Send): Promise<boolean> {
  if (env.TURNSTILE_MODE === "mock") return token === "mock-valid";
  if (!env.TURNSTILE_SECRET_KEY) return false;
  const form = new URLSearchParams({ secret: env.TURNSTILE_SECRET_KEY, response: token });
  const response = await send("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body: form });
  if (!response.ok) return false;
  const result = await response.json() as { success?: boolean };
  return result.success === true;
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]!);
}

async function sendResend(lead: z.infer<typeof leadSchema>, env: Env, send: Send): Promise<boolean> {
  const mock = env.RESEND_MODE === "mock";
  if (!mock && (!env.RESEND_API_KEY || !env.RESEND_FROM)) return false;
  const to = mock ? "preview@example.invalid" : (env.RESEND_FROM || "");
  const from = mock ? "Preview <preview@example.invalid>" : (env.RESEND_FROM || "");
  const key = mock ? "synthetic-resend-key" : (env.RESEND_API_KEY || "");
  const response = await send("https://api.resend.com/emails", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + key },
    body: JSON.stringify({
      from, to: [to], subject: mock ? "Simulated lead" : "Solicitud de diagnóstico",
      html: "<p>" + escapeHtml(lead.name) + " · " + escapeHtml(lead.service) + "</p>",
    }),
  });
  return response.ok;
}

export async function handleRequest(request: Request, env: Env, send: Send = fetch): Promise<Response> {
  const url = new URL(request.url);
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders(request, env) });
  if (request.method === "GET" && url.pathname === "/api/health") return json(request, env, { ok: true, service: "leads-api", mode: env.RESEND_MODE === "mock" ? "mock" : "live" });
  if (request.method !== "POST" || url.pathname !== "/api/leads") return json(request, env, { error: "not_found" }, 404);
  const length = Number(request.headers.get("content-length") || 0);
  if (length > 32_000) return json(request, env, { error: "payload_too_large" }, 413);

  let input: unknown;
  try { input = await request.json(); } catch { return json(request, env, { error: "invalid_json" }, 400); }
  if (!input || typeof input !== "object" || Array.isArray(input)) return json(request, env, { error: "invalid_request" }, 422);
  if (typeof (input as { website?: unknown }).website === "string" && (input as { website: string }).website.length > 0) return json(request, env, { ok: true }, 200);
  const parsed = leadSchema.safeParse(input);
  if (!parsed.success) return json(request, env, { error: "invalid_request" }, 422);

  const sendMock: Send = env.RESEND_MODE === "mock" && send === fetch
    ? async () => Response.json({ id: "synthetic-resend-id" }, { status: 200 })
    : send;
  let verified = false;
  try { verified = await verifyTurnstile(parsed.data.turnstileToken, env, sendMock); } catch { verified = false; }
  if (!verified) return json(request, env, { error: "turnstile_failed" }, 403);
  let sent = false;
  try { sent = await sendResend(parsed.data, env, sendMock); } catch { sent = false; }
  if (!sent) return json(request, env, { error: "email_unavailable" }, 503);
  return json(request, env, { ok: true, mode: env.RESEND_MODE === "mock" ? "mock" : "live" }, 201);
}

const worker = { fetch(request: Request, env: Env): Promise<Response> { return handleRequest(request, env); } };
export default worker;
