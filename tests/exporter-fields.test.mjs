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

test("normaliza o município sem alterar a captura nem repetir a cidade", () => {
  const address = {city_name: "Hong Kong", complement: "Torre A"};
  const form = exporterForm({address});
  assert.equal(form["address.city_name"], "EXTERIOR");
  assert.equal(form["address.complement"], "Torre A - Hong Kong");
  assert.equal(address.city_name, "Hong Kong");
  const again = exporterForm({address: {municipio: "HONG KONG", complemento: form["address.complement"]}});
  assert.equal(again["address.complement"], form["address.complement"]);
  assert.equal(exporterForm({address: {city_name: "EXTERIOR"}})["address.complement"], "");
});

test("permite revisar um complemento longo sem cortar a cidade", () => {
  const form = exporterForm({address: {city_name: "Hong Kong", complement: "A".repeat(49)}});
  assert.match(form["address.complement"], / - Hong Kong$/);
  assert.match(exporterError("address.complement", form["address.complement"]), /61 caracteres/);
});
