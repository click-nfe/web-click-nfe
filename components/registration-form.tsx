"use client";

import axios from "axios";
import { ArrowRight, Building2, Check, LoaderCircle, LockKeyhole, UserRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useRef, useState } from "react";

import { PasswordField } from "@/components/password-field";
import { cnpjCharacters, formatCnpj, isValidCnpj } from "@/lib/client-display";
import { routes } from "@/lib/api/routes";
import { bffClient } from "@/lib/bff/client";

const steps = [
  { label: "Sua empresa", icon: Building2 },
  { label: "Administrador", icon: UserRound },
  { label: "Senha", icon: LockKeyhole },
];

function RegistrationSteps({ step, onSelect, busy }: {
  step: number;
  onSelect: (index: number) => void;
  busy: boolean;
}) {
  return (
    <ol aria-label="Etapas do cadastro" className="relative mb-9 grid grid-cols-3">
      {steps.map(({ label, icon: Icon }, index) => {
        const done = index < step;
        const current = index === step;
        return (
          <li key={label} className="relative" aria-current={current ? "step" : undefined}>
            {index > 0 && (
              <span aria-hidden="true" className="absolute top-5 right-1/2 h-0.5 w-full bg-border">
                <span className={`block h-full origin-left bg-primary transition-transform duration-300 motion-reduce:transition-none ${index <= step ? "scale-x-100" : "scale-x-0"}`} />
              </span>
            )}
            <button
              type="button"
              disabled={!done || busy}
              onClick={() => onSelect(index)}
              className="group relative z-10 flex w-full flex-col items-center gap-3 rounded-xl enabled:cursor-pointer"
            >
              <span className={`grid size-10 place-items-center rounded-full border transition duration-300 motion-reduce:transition-none ${
                done ? "border-primary bg-primary text-primary-foreground group-hover:scale-105"
                  : current ? "border-primary bg-primary text-primary-foreground ring-4 ring-primary/15"
                  : "border-border bg-background text-muted-foreground"
              }`}>
                {done ? <Check size={19} strokeWidth={2.6} /> : <Icon size={18} />}
              </span>
              <span className={`text-xs sm:text-sm ${done || current ? "font-semibold text-sage-strong" : "text-muted-foreground"}`}>
                {done && <span className="sr-only">Etapa concluída. Editar: </span>}
                {label}
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

export function RegistrationForm() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [company, setCompany] = useState("");
  const [cnpj, setCnpj] = useState("");
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const form = useRef<HTMLFormElement>(null);
  const focusNext = useRef(false);

  useEffect(() => {
    if (focusNext.current) {
      form.current?.querySelector<HTMLInputElement>("input:not([type=hidden])")?.focus();
      focusNext.current = false;
    }
  }, [step]);

  function goTo(index: number, message: string | null = null) {
    setError(message);
    focusNext.current = true;
    setStep(index);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;
    if (step === 0) {
      if (!company.trim()) return setError("Informe o nome da organização.");
      if (!isValidCnpj(cnpj)) return setError("Informe um CNPJ válido.");
      return goTo(1);
    }
    if (step === 1) {
      if (!name.trim()) return setError("Informe o nome do administrador.");
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) return setError("Informe um e-mail válido.");
      if (phone.trim() && (!/^\+?[0-9 ().-]+$/.test(phone.trim()) || !/^\d{10,15}$/.test(phone.replace(/\D/g, "")))) {
        return setError("Informe um telefone com DDD ou deixe o campo em branco.");
      }
      return goTo(2);
    }
    if (!password.trim() || password.length < 16) return setError("Crie uma senha com pelo menos 16 caracteres.");
    if (password !== confirmation) return setError("As senhas informadas não coincidem.");

    setLoading(true);
    setError(null);
    try {
      await bffClient.post(routes.bff.auth.register, {
        organization_name: company.trim(),
        cnpj: cnpjCharacters(cnpj),
        telefone: phone.trim() || null,
        name: name.trim(),
        email: email.trim(),
        password,
      });
      setPassword("");
      setConfirmation("");
      setStep(steps.length);
      router.replace("/login?registered=1");
    } catch (requestError) {
      setLoading(false);
      const data = axios.isAxiosError<{ error?: string; code?: string }>(requestError)
        ? requestError.response?.data : null;
      const message = data?.error ?? "Não foi possível concluir o cadastro. Tente novamente.";
      if (data?.code === "organization_name_in_use" || data?.code === "cnpj_in_use" || data?.code === "invalid_cnpj") return goTo(0, message);
      if (data?.code === "email_in_use" || data?.code === "invalid_phone") return goTo(1, message);
      setError(message);
    }
  }

  return (
    <form ref={form} onSubmit={handleSubmit} className="mt-9" aria-busy={loading}>
      <RegistrationSteps step={step} onSelect={goTo} busy={loading} />
      <fieldset key={step} disabled={loading} className="min-w-0 space-y-5">
        <legend className="sr-only">{steps[step]?.label}</legend>
        {step === 0 && (
          <>
            <div>
              <label htmlFor="organization_name" className="field-label">Nome da organização</label>
              <input id="organization_name" name="organization_name" required maxLength={255} autoComplete="organization"
                value={company} onChange={(event) => setCompany(event.target.value)} className="field-input" placeholder="Nome da sua empresa" />
            </div>
            <div>
              <label htmlFor="cnpj" className="field-label">CNPJ</label>
              <input id="cnpj" name="cnpj" required maxLength={18} autoCapitalize="characters" spellCheck={false}
                value={cnpj} onChange={(event) => setCnpj(formatCnpj(event.target.value))}
                className="field-input" placeholder="00.000.000/0000-00" />
            </div>
          </>
        )}
        {step === 1 && (
          <>
            <div>
              <label htmlFor="name" className="field-label">Nome do administrador</label>
              <input id="name" name="name" required maxLength={255} autoComplete="name"
                value={name} onChange={(event) => setName(event.target.value)} className="field-input" placeholder="Seu nome" />
            </div>
            <div>
              <label htmlFor="email" className="field-label">E-mail de acesso</label>
              <input id="email" name="email" type="email" required maxLength={255} autoComplete="email"
                value={email} onChange={(event) => setEmail(event.target.value)} className="field-input" placeholder="voce@empresa.com.br" />
            </div>
            <div>
              <label htmlFor="telefone" className="field-label">Telefone <span className="font-normal text-muted-foreground">(opcional)</span></label>
              <input id="telefone" name="telefone" type="tel" maxLength={64} autoComplete="tel"
                value={phone} onChange={(event) => setPhone(event.target.value)} className="field-input" placeholder="(00) 00000-0000" />
            </div>
          </>
        )}
        {step === 2 && (
          <>
            <input type="hidden" name="email" autoComplete="username" value={email} />
            <PasswordField id="password" name="password" autoComplete="new-password" minLength={16} maxLength={128}
              placeholder="Mínimo de 16 caracteres" value={password} onChange={(event) => setPassword(event.target.value)} />
            <PasswordField id="confirm_password" name="confirm_password" label="Confirme a senha" autoComplete="new-password"
              minLength={16} maxLength={128} placeholder="Digite a senha novamente"
              value={confirmation} onChange={(event) => setConfirmation(event.target.value)} />
          </>
        )}
      </fieldset>
      {error && <p role="alert" className="mt-4 rounded-xl border border-destructive/25 bg-destructive/8 px-4 py-3 text-sm text-destructive">{error}</p>}
      <button type="submit" disabled={loading} className="button button-primary mt-6 min-h-12 w-full">
        {loading ? "Criando acesso..." : step === 2 ? "Criar conta" : "Continuar"}
        {loading ? <LoaderCircle size={17} className="animate-spin" /> : <ArrowRight size={17} />}
      </button>
    </form>
  );
}
