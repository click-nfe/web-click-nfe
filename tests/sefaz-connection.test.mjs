import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";
import { AxiosError } from "axios";

// Executa o tratamento real das rotas fora do servidor Next.
const hooks = registerHooks({
  resolve(spec, context, next) {
    if (spec === "server-only") return { url: "data:text/javascript,export{}", shortCircuit: true };
    if (spec === "next/server") return next("next/server.js", context);
    if (spec.startsWith("@/")) return next(new URL("../" + spec.slice(2) + ".ts", import.meta.url).href, context);
    return next(spec, context);
  },
});
const { importProcessApiErrorResponse } = await import("../lib/api/import-process-route-helpers.ts");
hooks.deregister();

function simulate(operation, status, data) {
  const error = new AxiosError("test", "ERR_BAD_RESPONSE", undefined, undefined, { status, data });
  return importProcessApiErrorResponse(operation, error);
}

test("consulta SEFAZ preserva 503 e a referência sem repassar a resposta bruta", async () => {
  const response = simulate("nfe.sefaz.connection", 503, {
    error: "sefaz_status_unavailable", message: "Falha TLS.", reference: "1234567890abcdef", raw: "privado",
  });
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), {
    error: "sefaz_status_unavailable", reference: "1234567890abcdef",
    message: "Falha TLS. Referência: 1234567890abcdef.",
  });
});

test("falhas de gateway distinguem consulta, transmissão e DUIMP", async () => {
  for (const [operation, pattern] of [
    ["nfe.sefaz.connection", /SEFAZ/],
    ["nfe.sefaz.transmit", /situação da chave/],
    ["import-process.duimp.fetch", /Portal Único/],
  ]) {
    const response = simulate(operation, 502, "<html>privado</html>");
    assert.equal(response.status, 502);
    const body = await response.json();
    assert.match(body.message, pattern);
    assert.doesNotMatch(body.message, /privado/);
  }
});
