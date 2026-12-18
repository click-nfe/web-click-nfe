import assert from "node:assert/strict";
import { test } from "node:test";
import { productText, productTextError } from "../lib/nfe-product-text.ts";

test("conta o texto fiscal, inclusive a conversão de unidades, sem cortar ao colar", () => {
  assert.equal(productText("  180 μA\n100 a 950 Ω  "), "180 µA 100 a 950 OHMS");
  assert.equal(productText("Sensor 50Ω"), "Sensor 50 OHMS");
  assert.equal(productTextError("Á".repeat(120), "description"), "");
  assert.match(productTextError("Á".repeat(121), "description"), /120/);
  assert.equal(productTextError("a".repeat(494) + "5 Ω", "additional_info"), "");
  assert.match(productTextError("a".repeat(495) + "5 Ω", "additional_info"), /501.*500/);
});

test("somente o complemento pode ficar vazio e símbolos desconhecidos pedem revisão", () => {
  assert.match(productTextError("   ", "description"), /descrição/);
  assert.equal(productTextError("   ", "additional_info"), "");
  assert.match(productTextError("Modelo ΩZ", "description"), /Ω/);
  assert.match(productTextError("Série ★", "additional_info"), /★/);
});
