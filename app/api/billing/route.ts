import axios from "axios";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { apiClient, bearerConfig } from "@/lib/api/server-client";
import { ACCESS_COOKIE } from "@/lib/auth-cookies";

const reply = (data: unknown, status = 200) =>
  NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store" } });

async function forward(body?: Record<string, unknown>) {
  const token = (await cookies()).get(ACCESS_COOKIE)?.value;
  if (!token) return reply({ message: "Sessão expirada." }, 401);
  try {
    const config = bearerConfig(token);
    const result = body
      ? await apiClient.post("/billing", body, config)
      : await apiClient.get("/billing", config);
    return reply(result.data);
  } catch (error) {
    if (axios.isAxiosError(error) && error.response && [400, 401, 403, 409, 422, 503].includes(error.response.status)) {
      const message = error.response.data?.message;
      if (typeof message === "string") return reply({ message }, error.response.status);
      if (error.response.status === 401) return reply({ message: "Sessão expirada." }, 401);
    }
    return reply({ message: "Não foi possível atualizar os créditos. Consulte o histórico antes de tentar novamente." }, 502);
  }
}

export async function GET() {
  return forward();
}

export async function POST(request: Request) {
  if (!request.headers.get("content-type")?.startsWith("application/json") ||
      request.headers.get("sec-fetch-site") === "cross-site") {
    return reply({ message: "Requisição inválida." }, 400);
  }
  const input = await request.json().catch(() => null);
  if (!input || !["checkout", "cancel", "abandon", "sync"].includes(input.action)) {
    return reply({ message: "Ação inválida." }, 400);
  }
  const { action, organization_id, code, cents, credits, order_id } = input;
  return forward({ action, organization_id, code, cents, credits, order_id });
}
