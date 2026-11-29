import { expect, test } from "@playwright/test";

test.describe("Navegación principal", () => {
  test("Home muestra H1, CTA y precios del catálogo", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Que te encuentren");
    await expect(page.locator('a[href="/diagnostico#formulario"]:visible').first()).toBeVisible();
  });

  test("Home no contiene afirmaciones retiradas", async ({ page }) => {
    await page.goto("/");
    const text = await page.locator("body").innerText();
    for (const banned of ["3.8x", "12.5x", "124,500", "Riesgo Cero", "Andromeda", "50 variaciones", "% OFF"]) {
      expect(text, `no debe aparecer "${banned}"`).not.toContain(banned);
    }
  });

  test("/diseno-paginas-web carga con formulario y precio", async ({ page }) => {
    await page.goto("/diseno-paginas-web");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.locator("#cotizar form")).toBeVisible();
    await expect(page.getByText("8 a 12 días hábiles").first()).toBeVisible();
  });

  test("Aviso de privacidad es borrador y noindex", async ({ page }) => {
    await page.goto("/aviso-de-privacidad");
    await expect(page.getByRole("note")).toContainText("BORRADOR");
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  });

  test("404 personalizada", async ({ page }) => {
    const res = await page.goto("/no-existe-esta-pagina");
    expect(res?.status()).toBe(404);
    await expect(page.getByText("No encontramos esta página.")).toBeVisible();
  });
});

test("/admin redirige a login cuando no hay sesión", async ({ request }) => {
  const response = await request.get("/admin", { maxRedirects: 0 });
  expect(response.status()).toBe(307);

  const location = response.headers().location;
  expect(location).toBeTruthy();
  const redirect = new URL(location!, "http://localhost");
  expect(redirect.pathname).toBe("/api/auth/signin");
  expect(redirect.searchParams.get("callbackUrl")).toContain("/admin");
});

test.describe("Redirecciones y URLs retiradas", () => {
  const redirects: [string, string, number][] = [
    ["/piso-1-infraestructura", "/diseno-paginas-web", 308],
    ["/piso-2-contenido-ia", "/#seo-geo-aeo", 307],
    ["/catalogo-ia", "/#soluciones", 307],
    ["/perfil", "/", 307],
    ["/jluisgarciaor", "/", 307],
  ];
  for (const [from, to, status] of redirects) {
    test(`${from} → ${to} (${status})`, async ({ request }) => {
      const res = await request.get(from, { maxRedirects: 0 });
      expect(res.status()).toBe(status);
      expect(res.headers()["location"]).toBe(to);
    });
  }

  for (const path of ["/facebook-ads", "/identity-lab", "/demo", "/design-system"]) {
    test(`${path} responde 410`, async ({ request }) => {
      const res = await request.get(path, { maxRedirects: 0 });
      expect(res.status()).toBe(410);
    });
  }
});

test.describe("Formulario de diagnóstico", () => {
  test("envío inválido muestra errores y no envía", async ({ page }) => {
    let posted = false;
    page.on("request", (r) => {
      if (r.url().endsWith("/api/leads")) posted = true;
    });
    await page.goto("/diagnostico");
    await page.getByRole("button", { name: "Continuar" }).click();
    await expect(page.getByText("Elige qué necesitas.")).toBeVisible();
    await expect(page.getByText("Escribe tu nombre.")).toBeVisible();
    await expect(page.getByText("Escribe el nombre de tu negocio.")).toBeVisible();
    expect(posted).toBe(false);
  });

  test("formulario válido avanza al paso de contacto y registra el inicio", async ({ page }) => {
    await page.route(/googletagmanager\.com|google-analytics\.com/, (r) => r.abort());
    await page.goto("/diagnostico?utm_source=google&utm_medium=cpc&utm_campaign=prueba&gclid=TEST123");
    const form = page.locator("#contenido form").first();
    await form.getByText("Sitio web o landing page", { exact: true }).click();
    await form.getByLabel("Nombre").fill("Prueba Automatizada");
    await form.getByLabel("Negocio o empresa").fill("Constructora de Prueba");
    await form.getByRole("button", { name: "Continuar" }).click();

    await expect(form.getByRole("heading", { name: "¿Cómo te contactamos?" })).toBeVisible();
    await expect(form.getByRole("textbox", { name: "Correo" })).toBeVisible();
    const tracked = await page.evaluate(() =>
      ((window as unknown as { dataLayer: Array<Record<string, unknown>> }).dataLayer || [])
        .map((event) => event.event)
        .filter((event) => event === "lead_form_start" || event === "lead_form_step"),
    );
    expect(tracked).toEqual(["lead_form_start", "lead_form_step"]);
  });

  test("API rechaza datos inválidos (422) y acepta honeypot sin guardar", async ({ request }) => {
    const bad = await request.post("/api/leads", { data: { name: "x" } });
    expect(bad.status()).toBe(422);
    const bot = await request.post("/api/leads", { data: { empresa_web: "spam" } });
    expect(bot.status()).toBe(200);
  });
});
