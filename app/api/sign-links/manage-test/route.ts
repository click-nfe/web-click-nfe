import { cookies } from "next/headers";
import { getApiTarget } from "@/lib/api/server-client";
import { ACCESS_COOKIE } from "@/lib/auth-cookies";

const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };

async function manage(request: Request) {
  const token = (await cookies()).get(ACCESS_COOKIE)?.value;
  if (!token) return Response.json({ message: "Sessão expirada." }, { headers, status: 401 });
  const post = request.method === "POST";
  const candidates = !post && new URL(request.url).searchParams.get("view") === "candidates";
  let body: string | undefined;
  if (post) {
    if (!request.headers.get("content-type")?.startsWith("application/json")
        || Number(request.headers.get("content-length")) > 1024) return new Response(null, { status: 400 });
    const input = await request.json().catch(() => null);
    const a1 = input?.action === "create_a1";
    if (!input || Object.keys(input).length !== (a1 ? 3 : 2)
        || (a1 ? typeof input.cnpj !== "string" || !/^[0-9]{14}$/.test(input.cnpj)
          : !["create", "clear", "revoke", "download"].includes(input.action))
        || !(input.id === null || (typeof input.id === "string" && /^[a-f0-9-]{36}$/.test(input.id)))) {
      return new Response(null, { status: 400 });
    }
    body = JSON.stringify({ action: input.action, id: input.id, ...(a1 ? { cnpj: input.cnpj } : {}) });
  }
  try {
    const result = await fetch(getApiTarget() + (candidates ? "/sign-test/candidates" : "/sign-test/manage"), {
      method: request.method, headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
      body, redirect: "error", cache: "no-store", signal: AbortSignal.timeout(30000),
    });
    if (result.ok && post && result.headers.get("content-type")?.includes("application/xml")) {
      return new Response(result.body, { headers: { ...headers, "Content-Type": "application/xml",
        "Content-Disposition": "attachment; filename=Teste-Click-assinado.xml" } });
    }
    return Response.json(await result.json(), { headers, status: result.status });
  } catch {
    return Response.json({ message: "Não foi possível consultar o teste." }, { headers, status: 502 });
  }
}

export { manage as GET, manage as POST };
