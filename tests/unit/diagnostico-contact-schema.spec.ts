import { expect, test } from "@playwright/test";
import { leadDetailsSchema, leadSchema } from "../../src/lib/contact/schema";

const base = {
  servicio: "web",
  nombre: "Prueba local",
  empresa: "Empresa de prueba",
  sitio: "",
  mensaje: "",
  email: "",
  telefono: "5512345678",
  presupuesto: "",
  urgencia: "",
  canal: "whatsapp",
  consentimiento: true,
  website: "",
};

test("el lead mínimo de WhatsApp no requiere email ni detalles posteriores", () => {
  expect(leadSchema.safeParse(base).success).toBe(true);
});

test("el canal correo exige email y no requiere teléfono", () => {
  expect(leadSchema.safeParse({ ...base, canal: "correo", telefono: "" }).success).toBe(false);
  expect(leadSchema.safeParse({ ...base, canal: "correo", email: "prueba@example.com", telefono: "" }).success).toBe(true);
});

test("los detalles posteriores son opcionales y respetan límites", () => {
  expect(leadDetailsSchema.safeParse({}).success).toBe(true);
  expect(leadDetailsSchema.safeParse({ mensaje: "x".repeat(601) }).success).toBe(false);
});
