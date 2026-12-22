import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";
import { AxiosError } from "axios";

const hooks = registerHooks({
  resolve(spec, context, next) {
    if (spec === "next/server") return next("next/server.js", context);
    if (spec.startsWith("@/")) return next(new URL("../" + spec.slice(2) + ".ts", import.meta.url).href, context);
    return next(spec, context);
  },
});
const { POST } = await import("../app/api/auth/register/route.ts");
const { apiClient } = await import("../lib/api/server-client.ts");
hooks.deregister();

function signup(organization_name) {
  return POST(new Request("http://localhost/api/auth/register", {
    method: "POST",
    body: JSON.stringify({
      organization_name, cnpj: "00000000000191", telefone: "(41) 99999-1234", name: "Ana", email: "ana@example.org", password: "teste-de-cadastro",
      organization_slug: "nao-usar", role: "admin",
    }),
  }));
}

function conflict(error) {
  return new AxiosError("test", "ERR_BAD_REQUEST", undefined, undefined, {
    status: 409, data: { error, message: "Já cadastrado." },
  });
}

test("cadastro deriva o identificador e altera só esse campo se ele já existir", async (t) => {
  const requests = [];
  t.mock.method(apiClient, "post", async (_, body) => {
    requests.push(body);
    if (requests.length === 1) throw conflict("organization_slug_in_use");
    return { data: { ok: true } };
  });
  const response = await signup("  Agência & Importação  ");
  assert.equal(response.status, 201);
  assert.equal(requests.length, 2);
  assert.equal(requests[0].organization_slug, "agencia-importacao");
  assert.ok(!("role" in requests[0]));
  assert.equal(requests[0].cnpj, "00000000000191");
  assert.equal(requests[0].telefone, "(41) 99999-1234");
  const slug = requests[1].organization_slug;
  assert.match(slug, /^agencia-importacao-[a-f0-9]{8}$/);
  assert.deepEqual(requests[1], { ...requests[0], organization_slug: slug });
});

test("cadastro não repete a criação por conflito de nome, e-mail ou motivo desconhecido", async (t) => {
  for (const code of ["organization_name_in_use", "cnpj_in_use", "email_in_use", "registration_conflict"]) {
    const request = t.mock.method(apiClient, "post", async () => { throw conflict(code); });
    const response = await signup("Grupo");
    assert.equal(response.status, 409);
    assert.equal((await response.json()).code, code);
    assert.equal(request.mock.callCount(), 1);
    request.mock.restore();
  }
});

test("colisões repetidas têm limite e o identificador continua cabendo na API", async (t) => {
  const request = t.mock.method(apiClient, "post", async () => { throw conflict("organization_slug_in_use"); });
  const response = await signup("São Paulo ".repeat(20));
  assert.equal(response.status, 409);
  assert.equal(request.mock.callCount(), 3);
  for (const { arguments: [, body] } of request.mock.calls) {
    assert.ok(body.organization_slug.length <= 100);
    assert.match(body.organization_slug, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
  }
});
