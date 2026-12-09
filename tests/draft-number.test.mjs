import assert from "node:assert/strict";
import { test } from "node:test";
import { nextDraftNumber } from "../lib/draft-number.ts";

const series = { series: "001", environment: "production", model: "55", initial_number: 9, current_number: 8,
  last_reserved_number: null, max_number: 999999999, status: "active" };
test("série 1 localiza 001 e oferece 9; contador 8 não é o número da nota", () => {
  assert.equal(nextDraftNumber([series], "1"), 9);
  assert.equal(nextDraftNumber([{ ...series, last_reserved_number: 9 }], "01"), 10);
});
test("não sugere reserva para séries ambíguas, inativas, esgotadas ou de outro ambiente", () => {
  for (const rows of [[], [series, { ...series, series:"1" }], [{...series, status:"inactive"}],
    [{...series, max_number:8}], [{...series, environment:"homologation"}]]) {
    assert.equal(nextDraftNumber(rows, "1"), null);
  }
});
