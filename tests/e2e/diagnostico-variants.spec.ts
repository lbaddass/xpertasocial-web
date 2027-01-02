import { expect, test } from "@playwright/test";

const cases = [
  { query: "?servicio=web", title: "Tu página web, lista para recibir cotizaciones", cta: "Solicitar mi cotización" },
  { query: "?servicio=seo", title: "Haz que tus clientes te encuentren en Google y en la IA", cta: "Solicitar mi diagnóstico SEO" },
  { query: "", title: "Web, publicidad y medición conectadas para vender más", cta: "Solicitar mi diagnóstico" },
];

test.describe("Variantes de campaña en /diagnostico", () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  for (const item of cases) {
    test(`${item.query || "sin servicio"}: variante, cabecera y formulario`, async ({ page }) => {
      await page.goto(`/diagnostico${item.query}`);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(item.title);
      await expect(page.getByRole("link", { name: item.cta })).toHaveAttribute("href", "#formulario");
      await expect(page.getByRole("link", { name: "Aviso de privacidad" }).first()).toBeVisible();
      await expect(page.getByRole("navigation", { name: "Navegación principal" })).toHaveCount(0);
      await expect(page.getByRole("button", { name: "Abrir opciones de contacto" })).toHaveCount(0);

      if (!item.query) await page.locator("#f-servicio").selectOption("no-se");

      const notice = page.getByRole("region", { name: "Preferencias de medición" });
      await expect(notice).toBeVisible();
      const accept = page.getByRole("button", { name: "Aceptar", exact: true });
      const reject = page.getByRole("button", { name: "Rechazar", exact: true });
      expect(await accept.boundingBox()).toMatchObject({ height: 44 });
      expect(await reject.boundingBox()).toMatchObject({ height: 44 });

      await page.getByLabel("Nombre", { exact: true }).fill("Prueba visual");
      await page.getByLabel("Negocio o empresa").fill("Empresa de prueba");
      await expect(page.getByText("¿Por dónde te contactamos? Elige uno")).toBeVisible();
      await expect(page.locator("#f-telefono")).toBeVisible();
      await expect(page.getByLabel("Autorizo a XpertaSocial")).toBeVisible();
      await expect(page.getByRole("button", { name: item.cta })).toBeVisible();
      await expect(page).toHaveURL(/servicio=(web|seo)|\/diagnostico$/);
    });
  }

  test("el precio del paquete corporativo se mantiene en una sola línea", async ({ page }) => {
    await page.goto("/diagnostico?servicio=web");
    await expect(page.getByText("desde $7,500", { exact: true })).toHaveCSS("white-space", "nowrap");
  });

  test("web ofrece sus cinco paquetes con valores internos actuales", async ({ page }) => {
    await page.goto("/diagnostico?servicio=web");
    await page.getByRole("button", { name: "Cambiar" }).click();
    await expect(page.getByRole("button", { name: /Landing Express/ })).toBeVisible();
    await expect(page.getByRole("button", { name: /Landing Pro/ })).toBeVisible();
    await expect(page.getByRole("button", { name: /Sitio corporativo/ })).toBeVisible();
    await page.getByRole("button", { name: /Tienda Shopify/ }).click();
    await expect(page.getByText(/Tienda Shopify/)).toBeVisible();
    await expect(page.locator("#f-nombre")).toBeVisible();
  });

  test("los errores del paso 1 aparecen junto a los campos y conservan los datos", async ({ page }) => {
    await page.goto("/diagnostico?servicio=web");
    await page.getByRole("button", { name: "Solicitar mi cotización" }).click();
    await expect(page.getByText("Escribe tu nombre.")).toBeVisible();
    await expect(page.getByText("Escribe el nombre de tu negocio.")).toBeVisible();
    await page.getByLabel("Nombre", { exact: true }).fill("Ana Pérez");
    await expect(page.getByText("Escribe tu nombre.")).toHaveCount(0);
  });

  for (const variant of [
    { query: "?servicio=web", price: /Sitio corporativo desde \$7,500 MXN \+ IVA/, cta: "Solicitar mi cotización" },
    { query: "?servicio=seo", price: /Auditoría SEO técnica desde \$1,500 MXN \+ IVA/, cta: "Solicitar mi diagnóstico SEO" },
  ]) {
    test(`${variant.query} conserva H1, precio y CTA completos a 390 × 660 sin aviso`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 660 });
      await page.context().addCookies([{ name: "xs_measurement_consent", value: "none", url: "http://localhost:3100" }]);
      await page.goto(`/diagnostico${variant.query}`);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(page.getByText(variant.price)).toBeVisible();
      await expect(page.getByRole("link", { name: variant.cta })).toBeVisible();
      await expect(page.getByRole("region", { name: "Preferencias de medición" })).toHaveCount(0);
      const cta = await page.getByRole("link", { name: variant.cta }).boundingBox();
      expect(cta).not.toBeNull();
      expect(cta!.y + cta!.height).toBeLessThanOrEqual(660);
    });
  }

  for (const variant of [
    { query: "?servicio=web", cta: "Solicitar mi cotización" },
    { query: "?servicio=seo", cta: "Solicitar mi diagnóstico SEO" },
  ]) {
    test(`${variant.query} mantiene el CTA visible con el aviso a 390 × 660`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 660 });
      await page.goto(`/diagnostico${variant.query}`);
      await expect(page.getByRole("region", { name: "Preferencias de medición" })).toBeVisible();
      const cta = page.getByRole("link", { name: variant.cta });
      await expect(cta).toBeVisible();
      const bounds = await cta.boundingBox();
      expect(bounds).not.toBeNull();
      expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(660);
    });
  }

  test("el paso 1 web cabe en 390 × 844 después de activar el CTA del hero", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.context().addCookies([{ name: "xs_measurement_consent", value: "none", url: "http://localhost:3100" }]);
    await page.goto("/diagnostico?servicio=web");
    await page.getByRole("link", { name: "Solicitar mi cotización" }).click();
    await expect(page.getByText("Paso 1 de 2")).toBeVisible();
    await expect(page.getByRole("button", { name: "Solicitar mi cotización" })).toBeVisible();
    await expect.poll(async () => {
      const button = await page.getByRole("button", { name: "Solicitar mi cotización" }).boundingBox();
      return button ? button.y + button.height : Number.POSITIVE_INFINITY;
    }).toBeLessThanOrEqual(844);
  });
});


test("WhatsApp cabe en el selector de canal a 390 px", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/diagnostico?servicio=web");
  const whatsapp = page.getByRole("radio", { name: "WhatsApp" });
  await expect(whatsapp).toBeVisible();
  const right = await whatsapp.evaluate((element) => element.closest("label")?.getBoundingClientRect().right ?? Infinity);
  expect(right).toBeLessThanOrEqual(390);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test("CTA del hero se oculta al recibir confirmación de entrega", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/diagnostico?servicio=web");
  const heroCta = page.getByRole("link", { name: "Solicitar mi cotización" }).first();
  await expect(heroCta).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new Event("xs-diagnostic-lead-confirmed")));
  await expect(heroCta).toHaveCount(0);
});
