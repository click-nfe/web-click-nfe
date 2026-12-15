import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { checkNfeConnection } from "@/lib/api/import-process";
import { importProcessApiErrorResponse } from "@/lib/api/import-process-route-helpers";
import { ACCESS_COOKIE } from "@/lib/auth-cookies";

export async function POST(_request: Request, context: { params: Promise<{ id: string; environment: string }> }) {
  const token = (await cookies()).get(ACCESS_COOKIE)?.value;
  if (!token) return NextResponse.json({ error: "Sessão não encontrada." }, { status: 401 });
  const { id, environment } = await context.params;
  if (environment !== "homologacao" && environment !== "producao") {
    return NextResponse.json({ error: "Ambiente inválido." }, { status: 400 });
  }
  try {
    return NextResponse.json(await checkNfeConnection(token, id, environment), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return importProcessApiErrorResponse("nfe.sefaz.connection", error);
  }
}
