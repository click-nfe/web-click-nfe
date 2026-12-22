import assert from "node:assert/strict";
import { test } from "node:test";
import { fileStage } from "../lib/nfe-file-stage.ts";

const numbered = {
  status: "xml_generated", number: 17, updated_at: "2026-12-18T10:55:00Z",
  latest_xml: { id: "v1", version_number: 1, generated_at: "2026-12-18T11:00:00Z", xsd_valid: true },
};
const signed = {
  ...numbered, status: "signed", updated_at: "2026-12-18T11:05:00Z",
  signed_xml: { ...numbered.latest_xml, id: "signed-1" },
};

test("a reserva retira o atalho sem número e uma edição oculta o XML anterior", () => {
  assert.equal(fileStage({ number: null }).kind, "working");
  assert.equal(fileStage({ number: 1 }).kind, "none");
  assert.equal(fileStage(numbered).id, "v1");
  assert.equal(fileStage({ ...numbered, updated_at: "2026-12-18T11:30:00Z" }).kind, "none");
  assert.equal(fileStage({ ...numbered, latest_xml: { ...numbered.latest_xml, xsd_valid: false } }).pdf, false);
});

test("a assinatura substitui a prévia; pendência, rejeição e denegação não liberam DANFE oficial", () => {
  assert.equal(fileStage(signed).id, "signed-1");
  for (const status of ["submission_pending", "submitted", "processing", "rejected", "denied"]) {
    const file = fileStage(signed, { status });
    assert.equal(file.kind, "signed");
    assert.equal(file.id, "signed-1");
    assert.notEqual(file.label, "Assinada");
  }
});

test("o PDF oficial só fica disponível com versão autorizada e sem cancelamento", () => {
  const status = { status: "authorized", authorized_xml_version_id: "proc-nfe" };
  assert.equal(fileStage(signed, { status: "authorized" }).pdf, false);
  assert.equal(fileStage(signed, status).kind, "authorized");
  assert.equal(fileStage(signed, status).pdf, true);
  assert.equal(fileStage({ ...signed, status: "cancelled" }, status).kind, "none");
});
