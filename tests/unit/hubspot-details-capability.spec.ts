import { createHash } from "node:crypto";
import { expect, test } from "@playwright/test";
import { attachHubSpotLeadDetails, createDetailsCapability } from "../../src/lib/contact/hubspot";

const details = { sitio: "empresa.example", mensaje: "<script>no</script>", presupuesto: "5-15k", urgencia: "mes" };

test("la capacidad se crea con hash, valida en HubSpot y se consume al guardar", async () => {
  const previousFetch = globalThis.fetch;
  const previousToken = process.env.HUBSPOT_PRIVATE_APP_TOKEN;
  process.env.HUBSPOT_PRIVATE_APP_TOKEN = "unit-test-token";
  const token = "a".repeat(64);
  let body = "";
  let patched = "";
  const calls: string[] = [];
  globalThis.fetch = async (input, init) => {
    calls.push(`${init?.method ?? "GET"} ${String(input)}`);
    if (init?.method === "POST") {
      const payload = JSON.parse(String(init.body)) as { properties: { hs_note_body: string } };
      body = payload.properties.hs_note_body;
      return new Response(JSON.stringify({ id: "12345" }), { status: 201 });
    }
    if (init?.method === "PATCH") {
      const payload = JSON.parse(String(init.body)) as { properties: { hs_note_body: string } };
      patched = payload.properties.hs_note_body;
      body = patched;
      return new Response("{}", { status: 200 });
    }
    return new Response(JSON.stringify({ properties: { hs_note_body: body } }), { status: 200 });
  };

  try {
    const noteId = await createDetailsCapability({ contactId: "456", token, lead: { folio: "XS-TEST" } as never });
    const expectedHash = createHash("sha256").update(token).digest("hex");
    expect(noteId).toBe("12345");
    expect(body).toContain(`XS_DETAILS_V1|${expectedHash}|`);
    await attachHubSpotLeadDetails({ noteId, token, details });
    expect(patched).toContain("XS_DETAILS_USED");
    expect(patched).toContain("&lt;script&gt;no&lt;/script&gt;");
    await expect(attachHubSpotLeadDetails({ noteId, token, details })).rejects.toThrow("Capacidad inválida o vencida");
    expect(calls.filter((call) => call.startsWith("PATCH "))).toHaveLength(1);
  } finally {
    globalThis.fetch = previousFetch;
    if (previousToken === undefined) delete process.env.HUBSPOT_PRIVATE_APP_TOKEN;
    else process.env.HUBSPOT_PRIVATE_APP_TOKEN = previousToken;
  }
});

test("la capacidad rechaza un token incorrecto", async () => {
  const previousFetch = globalThis.fetch;
  const previousToken = process.env.HUBSPOT_PRIVATE_APP_TOKEN;
  process.env.HUBSPOT_PRIVATE_APP_TOKEN = "unit-test-token";
  const expected = "b".repeat(64);
  const hash = createHash("sha256").update(expected).digest("hex");
  globalThis.fetch = async () => new Response(JSON.stringify({
    properties: { hs_note_body: `XS_DETAILS_V1|${hash}|${Date.now() + 60_000}` },
  }), { status: 200 });
  try {
    await expect(attachHubSpotLeadDetails({ noteId: "12345", token: "c".repeat(64), details })).rejects.toThrow("Capacidad inválida");
  } finally {
    globalThis.fetch = previousFetch;
    if (previousToken === undefined) delete process.env.HUBSPOT_PRIVATE_APP_TOKEN;
    else process.env.HUBSPOT_PRIVATE_APP_TOKEN = previousToken;
  }
});
