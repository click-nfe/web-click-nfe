import type { Metadata } from "next";
import Link from "next/link";

import { AuthLayout } from "@/components/auth-layout";
import { LoginForm } from "@/components/login-form";
import { LoginStory } from "@/components/login-story";

export const metadata: Metadata = {
  title: "Entrar",
  description: "Acesse sua organização no Click NFe.",
};

type LoginPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function safeNextPath(value: string | string[] | undefined) {
  const path = Array.isArray(value) ? value[0] : value;
  return path?.startsWith("/") && !path.startsWith("//") ? path : "/dashboard";
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const nextPath = safeNextPath(params.next);
  const sessionMessage = params.registered
    ? "Cadastro concluído. Entre com o e-mail e a senha que você criou."
    : params.expired
    ? "Sua sessão expirou. Entre novamente para continuar."
    : params.unavailable
      ? "A API está temporariamente indisponível. Tente novamente."
      : null;

  return (
    <AuthLayout aside={<LoginStory />}>
      <h1 className="font-display text-4xl font-semibold tracking-[-0.045em] sm:text-5xl">Bem-vindo de volta.</h1>
      {sessionMessage && (
        <p role="status" className="mt-6 rounded-xl border border-border bg-muted px-4 py-3 text-sm text-muted-foreground">{sessionMessage}</p>
      )}
      <LoginForm nextPath={nextPath} showRecent={!params.registered} />
      <p className="mt-8 text-center text-sm text-muted-foreground">
        Ainda não possui acesso?{" "}
        <Link href="/cadastro" className="font-semibold text-sage-strong hover:underline">Cadastre-se agora</Link>
      </p>
    </AuthLayout>
  );
}
