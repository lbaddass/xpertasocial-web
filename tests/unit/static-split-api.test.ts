import { describe, expect, it, vi } from "vitest";
import { handleRequest } from "../../workers/leads-api/src/index";

const env = {
  TURNSTILE_MODE: "mock",
  RESEND_MODE: "mock",
  CORS_ORIGINS: "https://static.example.test",
};

function lead(overrides: Record<string, unknown> = {}) {
  return {
    servicio: "web",
    nombre: "Ada Lovelace",
    empresa: "Analytical Engines",
    sitio: "",
    mensaje: "Quiero mejorar mi sitio",
    email: "ada@example.test",
    telefono: "",
    presupuesto: "nd",
    urgencia: "explorando",
    canal: "correo",
    plan: "",
    consentimiento: true,
    website: "",
    ...overrides,
  };
}

describe("static split leads API prototype", () => {
  it("reports health without exposing configuration", async () => {
    const response = await handleRequest(new Request("https://api.example.test/api/health"), env);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ ok: true, service: "leads-api", mode: "mock" });
  });

  it("accepts a complete mock lead and simulates Resend via fetch", async () => {
    const send = vi.fn(async () => Response.json({ id: "test-id" }));
    const request = new Request("https://api.example.test/api/leads", {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: "https://static.example.test" },
      body: JSON.stringify({ ...lead(), turnstileToken: "mock-valid" }),
    });
    const response = await handleRequest(request, env, send);
    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({ ok: true, mode: "mock" });
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0]?.[0]).toBe("https://api.resend.com/emails");
    expect(response.headers.get("Access-Control-Allow-Origin")).toBe("https://static.example.test");
  });

  it("returns success for honeypot submissions without contacting Resend", async () => {
    const send = vi.fn();
    const request = new Request("https://api.example.test/api/leads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...lead({ website: "filled by bot" }), turnstileToken: "mock-valid" }),
    });
    const response = await handleRequest(request, env, send);
    expect(response.status).toBe(200);
    expect(send).not.toHaveBeenCalled();
  });

  it("rejects malformed leads before simulated verification or email", async () => {
    const send = vi.fn();
    const request = new Request("https://api.example.test/api/leads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...lead({ email: "bad" }), turnstileToken: "mock-valid" }),
    });
    const response = await handleRequest(request, env, send);
    expect(response.status).toBe(422);
    expect(send).not.toHaveBeenCalled();
  });

  it("returns the same Zod field messages used by the current diagnostic form", async () => {
    const request = new Request("https://api.example.test/api/leads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...lead({ nombre: "", empresa: "", email: "bad", consentimiento: false }), turnstileToken: "mock-valid" }),
    });
    const response = await handleRequest(request, env);
    expect(response.status).toBe(422);
    expect(await response.json()).toMatchObject({
      ok: false,
      error: "validation",
      message: "Revisa los campos marcados.",
      fieldErrors: {
        nombre: "Escribe tu nombre.",
        empresa: "Escribe el nombre de tu negocio.",
        email: "Escribe un correo válido, por ejemplo nombre@empresa.com.",
        consentimiento: "Necesitamos tu autorización para contactarte.",
      },
    });
  });
});
