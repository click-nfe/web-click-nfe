import { getApiTarget } from "@/lib/api/server-client";

const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
const invalid = () => Response.json({ message: "Solicitação inválida." }, { status: 400, headers });

// Deliberately anonymous. No access cookies or client-provided URLs are forwarded.
export async function POST(request: Request, ctx: { params: Promise<{ action: string }> }) {
  const { action: name } = await ctx.params;
  const test = name.startsWith("test-");
  const action = test ? name.slice(5) : name;
  if (!["review", "preview", "xml", "complete"].includes(action)
      || !request.headers.get("content-type")?.startsWith("application/json")
      || Number(request.headers.get("content-length")) > 32768) return invalid();
  const input = await request.json().catch(() => null);
  const fields = action === "complete" ? ["token", "code", "cert", "signature"] : ["token", "code"];
  if (!input || Object.keys(input).length !== fields.length
    || fields.some((key) => typeof input[key] !== "string")
    || !/^[a-zA-Z0-9_-]{43}$/.test(input.token) || !/^\d{8}$/.test(input.code)) return invalid();
  const body = JSON.stringify(input);
  if (body.length > 32768) return invalid();
  try {
    const result = await fetch(getApiTarget() + (test ? "/sign-test/" : "/sign-links/") + action, {
      method: "POST", headers: { "Content-Type": "application/json" }, body,
      cache: "no-store", redirect: "error", signal: AbortSignal.timeout(45000),
    });
    const type = result.headers.get("content-type") || "";
    if (type.includes("application/json")) {
      return Response.json(await result.json(), { headers, status: result.status });
    }
    if (result.ok && ((action === "preview" && type.includes("application/pdf"))
        || (action === "xml" && type.includes("application/xml")))) {
      return new Response(result.body, { headers: { ...headers, "Content-Type": type,
        "Content-Disposition": "attachment" } });
    }
  } catch { /* Do not log credentials or upstream error bodies. */ }
  return Response.json({ message: "Serviço indisponível. Confirme o status com o operador." }, { headers, status: 502 });
}
