import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";

import { ACCESS_COOKIE } from "@/lib/auth-cookies";
import { organizationApiErrorResponse } from "@/lib/api/organization-route-helpers";
import { routes } from "@/lib/api/routes";
import { apiClient, bearerConfig } from "@/lib/api/server-client";

type Context = { params: Promise<{ id?: string[] }> };

async function handle(request: NextRequest, context: Context) {
  const token = (await cookies()).get(ACCESS_COOKIE)?.value;
  if (!token) return NextResponse.json({ message: "Sessão expirada." }, { status: 401 });
  const { id } = await context.params;
  const method = request.method;
  if (id && (id.length !== 1 || !/^[a-f0-9-]{36}$/i.test(id[0]))) {
    return NextResponse.json({ message: "Transportadora inválida." }, { status: 400 });
  }
  if ((method === "POST" && id) || (method === "PATCH" && !id)) return new NextResponse(null, { status: 405 });
  const target = routes.backend.carriers;
  const body = method !== "GET" ? await request.json().catch(() => null) : undefined;
  if (body === null) return NextResponse.json({ message: "Dados inválidos." }, { status: 400 });
  try {
    const result = await apiClient.request({
      ...bearerConfig(token), method, url: id ? target.detail(id[0]) : target.list,
      params: method === "GET" ? request.nextUrl.searchParams : undefined, data: body,
    });
    return NextResponse.json(result.data, { status: result.status });
  } catch (error) {
    return organizationApiErrorResponse("carriers", error);
  }
}

export { handle as GET, handle as POST, handle as PATCH };
