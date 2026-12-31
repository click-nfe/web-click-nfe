import assert from "node:assert/strict";
import { test } from "node:test";

import {
  applyPurpose, classificationPayload, initialChoices, ruleLabel, ruleOptions,
} from "../lib/item-rule-selection.ts";

const machine = {
  id: "machine", name: "Máquina", import_purpose: "fixed_asset", revision: 2,
  item_selection_only: true, icms_cst: "90", icms_rate: 0, icms_gross_up_rate: "19.5", cfop: "3551",
};
const parts = { ...machine, id: "parts", name: "Peças", item_selection_only: false, icms_rate: "19.5" };
const state = {
  snapshot_id: "current",
  rule_options_by_ncm: {
    "84249090": [machine, parts, { ...parts, id: "sale", import_purpose: "resale" }],
    "84242000": [{ ...parts, id: "gun", icms_rate: "12" }],
  },
  items: Array.from({ length: 12 }, (_, index) => ({
    duimp_item_number: String(index + 1), ncm: "8424.90.90", import_purpose: "fixed_asset",
    tax_rule: { id: index ? parts.id : machine.id, explicit_rule: !index, applied_revision: 2 },
  })),
};

test("reabrir e aplicar a mesma finalidade preserva só a exceção do primeiro item", () => {
  const choices = applyPurpose(initialChoices(state.items), "fixed_asset");
  const { options, selected } = ruleOptions(state, state.items[0], choices[1]);
  assert.deepEqual(options.map(r => r.id), ["machine", "parts"]);
  assert.match(ruleLabel(selected), /Base 19,5% · Alíquota 0%/);
  const { items } = classificationPayload(state, choices);
  assert.deepEqual(items[0], {
    duimp_item_number: "1", import_purpose: "fixed_asset", tax_rule_id: "machine", tax_rule_revision: 2,
  });
  assert.ok(items.slice(1).every(row => !("tax_rule_id" in row)));
  choices[1].rule = null;
  assert.equal(classificationPayload(state, choices).items[0].tax_rule_id, null);
});

test("bloqueia a troca silenciosa de regra por finalidade, NCM, revisão ou inativação", () => {
  const choices = initialChoices(state.items);
  assert.throws(() => classificationPayload(state, applyPurpose(choices, "resale")), /Item 1/);
  const otherNcm = { ...state.items[0], ncm: "84242000" };
  assert.deepEqual(ruleOptions(state, otherNcm, choices[1]).options.map(r => r.id), ["gun"]);
  assert.equal(ruleOptions(state, otherNcm, choices[1]).needsReview, true);
  for (const options of [[parts], [parts, { ...machine, revision: 3 }]]) {
    const refreshed = { ...state, rule_options_by_ncm: { "84249090": options } };
    assert.throws(() => classificationPayload(refreshed, choices), /Item 1/);
  }
});

test("uma escolha nova mantém o vínculo com o número do item, mesmo fora de ordem", () => {
  const items = [{ duimp_item_number: "9", ncm: "84242000" }, { duimp_item_number: "2", ncm: "84249090" }];
  const choices = applyPurpose(initialChoices(items), "fixed_asset");
  choices[2].rule = { id: "machine", revision: 2 };
  assert.deepEqual(classificationPayload({ ...state, items }, choices).items, [
    { duimp_item_number: "9", import_purpose: "fixed_asset" },
    { duimp_item_number: "2", import_purpose: "fixed_asset", tax_rule_id: "machine", tax_rule_revision: 2 },
  ]);
});
