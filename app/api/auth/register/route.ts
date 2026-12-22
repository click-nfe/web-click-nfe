import axios from "axios";
import { NextResponse } from "next/server";

import { registerOrganization, type Registration } from "@/lib/api/auth";
import { apiUnavailableMessage, logApiError } from "@/lib/api/errors";

type Signup = Omit<Registration, "organization_slug">;
type SignupError = { error?: string; message?: string };

function organizationSlug(name: string, suffix = "") {
  const base = name.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-/, "")
    .slice(0, 100 - suffix.length).replace(/-$/, "");
  return (base || "empresa") + suffix;
}

async function register(values: Signup) {
  // Só uma colisão explícita de identificador permite repetir o cadastro.
  for (let attempt = 0; ; attempt++) {
    const suffix = attempt === 0 ? "" : "-" + crypto.randomUUID().slice(0, 8);
    try {
      return await registerOrganization({
        ...values,
        organization_slug: organizationSlug(values.organization_name, suffix),
      });
    } catch (error) {
      if (attempt >= 2 || !axios.isAxiosError<SignupError>(error) ||
          error.response?.status !== 409 || error.response.data?.error !== "organization_slug_in_use") {
        throw error;
      }
    }
  }
}

export async function POST(request: Request) {
  let values: Signup;
  try {
    values = await request.json();
  } catch {
    return NextResponse.json({ error: "Preencha os dados do cadastro." }, { status: 400 });
  }
  const required = ["organization_name", "cnpj", "name", "email", "password"] as const;
  if (!values || required.some((key) => typeof values[key] !== "string" || !values[key].trim())) {
    return NextResponse.json({ error: "Preencha todos os campos do cadastro." }, { status: 400 });
  }

  if (values.telefone != null && typeof values.telefone !== "string") {
    return NextResponse.json({ code: "invalid_phone", error: "Telefone inválido." }, { status: 400 });
  }

  try {
    const result = await register({
      cnpj: values.cnpj.trim(),
      telefone: values.telefone?.trim() || null,
      organization_name: values.organization_name.trim(),
      name: values.name.trim(),
      email: values.email.trim(),
      password: values.password,
    });
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    if (axios.isAxiosError<SignupError>(error) && error.response && [400, 409, 413].includes(error.response.status)) {
      const { data, status } = error.response;
      const code = data?.error;
      const message = code === "organization_slug_in_use" || code === "registration_conflict"
        ? "Não foi possível cadastrar a empresa. Confira o nome e o e-mail informados."
        : data?.message ?? "Revise os dados informados.";
      return NextResponse.json({ error: message, code }, { status });
    }
    logApiError("auth.register", error);
    return NextResponse.json({ error: apiUnavailableMessage(error) }, { status: 502 });
  }
}
