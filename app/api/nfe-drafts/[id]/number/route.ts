import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { assignDraftNumber } from "@/lib/api/import-process";
import { importProcessApiErrorResponse } from "@/lib/api/import-process-route-helpers";
import { ACCESS_COOKIE } from "@/lib/auth-cookies";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

export async function PUT(request: Request, context: Context) {
  const token = (await cookies()).get(ACCESS_COOKIE)?.value;
  if (!token) return NextResponse.json({ error: "Sessão não encontrada." }, { status: 401 });
  const { id } = await context.params;
  try {
    return NextResponse.json(await assignDraftNumber(token, id, await request.json()));
  } catch (error) {
    return importProcessApiErrorResponse("nfe-draft.number", error);
  }
}
