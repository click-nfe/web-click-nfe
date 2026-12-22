import type { Metadata } from "next";
import Link from "next/link";

import { AuthLayout } from "@/components/auth-layout";
import { RegistrationForm } from "@/components/registration-form";

export const metadata: Metadata = {
  title: "Cadastre-se agora",
  description: "Crie a organização e o primeiro acesso de administrador no Click NFe.",
};

const introduction = "Cadastre sua empresa e a conta que administrará os acessos da sua equipe.";

export default function CadastroPage() {
  return (
    <AuthLayout
      aside={
        <div className="relative my-auto max-w-2xl">
          <p className="font-display text-5xl leading-[1.04] font-semibold tracking-[-0.045em] text-balance xl:text-6xl">
            Sua operação começa aqui.
          </p>
          <p className="mt-7 max-w-lg text-lg leading-8 opacity-80">{introduction}</p>
        </div>
      }
    >
      <h1 className="font-display text-4xl font-semibold tracking-[-0.045em] sm:text-5xl">
        Crie sua conta.
      </h1>
      <p className="mt-3 text-sm leading-6 text-muted-foreground lg:hidden">{introduction}</p>
      <RegistrationForm />
      <p className="mt-8 text-center text-sm text-muted-foreground">
        Já possui acesso?{" "}
        <Link href="/login" className="font-semibold text-sage-strong hover:underline">Entrar</Link>
      </p>
    </AuthLayout>
  );
}
