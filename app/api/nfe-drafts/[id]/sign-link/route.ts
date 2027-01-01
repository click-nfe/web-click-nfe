import { cookies } from "next/headers";
import { getApiTarget } from "@/lib/api/server-client";
import { ACCESS_COOKIE } from "@/lib/auth-cookies";

type Context = { params: Promise<{ id: string }> };
const headers = { "Cache-Control": "private, no-store" };

async function manage(request: Request, ctx: Context) {
  const token = (await cookies()).get(ACCESS_COOKIE)?.value;
  const { id } = await ctx.params;
  if (!token) return Response.json({ message: "Sessão expirada." }, { headers, status: 401 });
  if (!/^[a-f0-9-]{36}$/i.test(id)) return new Response(null, { status: 404 });
  const post = request.method === "POST";
  if (post && !request.headers.get("content-type")?.startsWith("application/json")) {
    return new Response(null, { status: 415 });
  }
  try {
    const result = await fetch(getApiTarget() + "/nfe-drafts/" + id + "/sign-link", {
      method: request.method, headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
      body: post ? JSON.stringify(await request.json()) : undefined,
      redirect: "error", cache: "no-store", signal: AbortSignal.timeout(30000),
    });
    return Response.json(await result.json(), { headers, status: result.status });
  } catch {
    return Response.json({ message: "Não foi possível consultar o convite." }, { headers, status: 502 });
  }
}

export { manage as GET, manage as POST };
