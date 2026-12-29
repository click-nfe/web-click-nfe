import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { importProcessApiErrorResponse } from "@/lib/api/import-process-route-helpers";
import { correctionDocument, corrections } from "@/lib/api/nfe-corrections";
import { ACCESS_COOKIE } from "@/lib/auth-cookies";

type Context = { params: Promise<{ id: string }> };
const noCache = { "Cache-Control": "no-store" };

export async function GET(request: Request, context: Context) {
  const token = (await cookies()).get(ACCESS_COOKIE)?.value;
  if (!token) return NextResponse.json({ error: "Sessão não encontrada." }, { status: 401 });
  const { id } = await context.params;
  const params = new URL(request.url).searchParams;
  const event = params.get("event");
  const kind = params.get("format");
  try {
    if (event === null && kind === null) {
      return NextResponse.json(await corrections(token, id), { headers: noCache });
    }
    if (!event || !/^[a-f0-9-]{36}$/i.test(event) || (kind !== "xml" && kind !== "pdf")) {
      return NextResponse.json({ error: "Arquivo inválido." }, { status: 400 });
    }
    const file = await correctionDocument(token, id, event, kind);
    return new Response(file.data, { headers: {
      ...noCache,
      "Content-Type": kind === "xml" ? "application/xml; charset=utf-8" : "application/pdf",
      "Content-Disposition": file.headers["content-disposition"] ?? 'attachment; filename="CCe.' + kind + '"',
    } });
  } catch (error) {
    return importProcessApiErrorResponse("nfe.sefaz.corrections", error);
  }
}

export async function POST(request: Request, context: Context) {
  const token = (await cookies()).get(ACCESS_COOKIE)?.value;
  if (!token) return NextResponse.json({ error: "Sessão não encontrada." }, { status: 401 });
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    return NextResponse.json({ error: "Esperado JSON." }, { status: 415 });
  }
  const action = await request.json().catch(() => null);
  if (!action || !["send", "reconcile"].includes(action.action)) {
    return NextResponse.json({ error: "Ação inválida." }, { status: 400 });
  }
  try {
    return NextResponse.json(await corrections(token, (await context.params).id, action), { headers: noCache });
  } catch (error) {
    return importProcessApiErrorResponse("nfe.sefaz.corrections", error);
  }
}
