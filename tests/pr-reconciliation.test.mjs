import assert from "node:assert/strict";
import { test } from "node:test";
import { buildPrCommand, parsePrReference } from "../lib/pr-reconciliation.ts";

const number = "26BR0000999999-1";
const header = "26BR00009999991;1.000,10;1200,00;20,02;1.020,12";
const line = "2\t01234567\t1000,10\t1200,00\t20,02";

test("a simulação omite a justificativa; a aplicação e o estorno a preservam", () => {
  const input = header + "\n" + line;
  const build = (action, reason) => buildPrCommand(action, "2026-01-01T00:00:00", input, number, reason);
  const reason = "Conferência com o documento estadual";
  for (const value of ["", reason]) {
    assert.equal("reason" in build("preview", value), false);
  }
  const apply = build("apply", reason);
  assert.deepEqual(apply.reference, build("preview", "").reference);
  assert.equal(apply.reason, reason);
  assert.equal(build("undo", reason).reason, reason);
  assert.equal("reference" in build("undo", reason), false);
});

test("lê valores brasileiros sem perder centavos, NCM ou ordem da DUIMP", () => {
  const ref = parsePrReference(header + "\r\n" + line, number);
  assert.equal(ref.invoice, "1020.12");
  assert.deepEqual(ref.items, [{ number: "2", ncm: "01234567", cif: "1000.10", base: "1200.00", icms: "20.02" }]);
});

test("recusa outra DUIMP, item duplicado e números ambíguos", () => {
  const input = header + "\n" + line;
  assert.throws(() => parsePrReference(input, number.replace("-1", "-2")), /DUIMP/);
  assert.throws(() => parsePrReference(input + "\n" + line, number), /duplicidade/);
  for (const invalid of ["1,001", "10.00,10", "1.000", "1e3", "-1,00", "1,000.10"])
    assert.throws(() => parsePrReference(input.replace("1000,10", invalid), number), /Linha 2/);
});
