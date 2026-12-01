import assert from "node:assert/strict";
import {test} from "node:test";
import {exporterForm, exporterError} from "../lib/exporter-fields.ts";

test("preserva o endereço da captura e identifica 61 caracteres antes do envio", () => {
  const original = "Á".repeat(61);
  const form = exporterForm({address: {street: original}});
  assert.equal(form["address.street"], original);
  assert.match(exporterError("address.street", original), /Logradouro: 61 caracteres/);
  assert.equal(exporterError("address.street", original.slice(1)), "");
  assert.match(exporterError("address.street", "A"), /2 a 60/);
  assert.equal(exporterError("address.number", "0"), "");
});
test("trata separadamente o BACEN ausente de outro exportador", () => {
  const second = exporterForm({name: "Shenzhen", country_name: "China"});
  assert.match(exporterError("country_code", second.country_code), /obrigatório/);
  assert.ok(exporterError("country_code", "0000"));
  assert.equal(exporterError("country_code", "1600"), "");
});
