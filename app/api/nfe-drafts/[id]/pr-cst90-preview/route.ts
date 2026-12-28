import axios from "axios";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { importProcessApiErrorResponse } from "@/lib/api/import-process-route-helpers";
import { routes } from "@/lib/api/routes";
import { apiClient, bearerConfig } from "@/lib/api/server-client";
import { ACCESS_COOKIE } from "@/lib/auth-cookies";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const token = (await cookies()).get(ACCESS_COOKIE)?.value;
  if (!token) return NextResponse.json({ error: "Sessão não encontrada." }, { status: 401 });
  const { id } = await context.params;
  const data = await request.json().catch(() => null);
  if (typeof data?.base !== "string" || !/^\d{1,13}(?:\.\d{1,2})?$/.test(data.base)) {
    return NextResponse.json({ error: "Informe a base do despacho com até dois decimais." }, { status: 400 });
  }
  try {
    const result = await apiClient.post<ArrayBuffer>(
      `${routes.backend.importProcess.draft(id)}/pr-cst90-preview`,
      { base: data.base },
      { ...bearerConfig(token), responseType: "arraybuffer" },
    );
    return new Response(result.data, {
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": 'attachment; filename="Simulacao-CST90.zip"',
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    if (axios.isAxiosError(error) && error.response && Buffer.isBuffer(error.response.data)) {
      try {
        error.response.data = JSON.parse(error.response.data.toString("utf8"));
      } catch {
        error.response.data = { error: "Não foi possível gerar a simulação." };
      }
    }
    return importProcessApiErrorResponse("nfe-draft.pr-cst90-preview", error);
  }
}
