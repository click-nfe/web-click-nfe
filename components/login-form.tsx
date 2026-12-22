"use client";

import { Dialog } from "@base-ui/react/dialog";
import { ArrowRight, ChevronRight, LoaderCircle, UserRound, X } from "lucide-react";
import Image from "next/image";
import { type FormEvent, type RefObject, useRef, useState, useSyncExternalStore } from "react";

import { PasswordField } from "@/components/password-field";
import { getLoginErrorMessage, login } from "@/lib/bff/auth";
import {
  forgetRecentAccount, parseRecentAccount, readRecentAccount, subscribeRecentAccount, type RecentAccount,
} from "@/lib/recent-account";

function CredentialsForm({ nextPath, email, passwordRef, loading, setLoading }: {
  nextPath: string;
  email?: string;
  passwordRef?: RefObject<HTMLInputElement | null>;
  loading: boolean;
  setLoading: (value: boolean) => void;
}) {
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;
    setLoading(true);
    setError(null);
    const data = new FormData(event.currentTarget);
    try {
      await login({
        email: email ?? String(data.get("email") ?? "").trim(),
        password: String(data.get("password") ?? ""),
      });
      window.location.assign(nextPath);
    } catch (requestError) {
      setError(getLoginErrorMessage(requestError));
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5" aria-busy={loading}>
      {email ? (
        <input type="hidden" name="email" value={email} autoComplete="username" />
      ) : (
        <div>
          <label htmlFor="email" className="field-label">E-mail</label>
          <input id="email" name="email" type="email" autoComplete="username" required
            placeholder="voce@empresa.com.br" className="field-input" />
        </div>
      )}
      <PasswordField ref={passwordRef} id={email ? "recent-password" : "password"} name="password"
        autoComplete="current-password" placeholder="Sua senha" />
      {error && (
        <p role="alert" className="rounded-xl border border-destructive/25 bg-destructive/8 px-4 py-3 text-sm text-destructive">
          {error}
        </p>
      )}
      <button type="submit" disabled={loading} className="button button-primary min-h-12 w-full">
        {loading ? <LoaderCircle className="animate-spin" size={17} /> : <ArrowRight size={17} />}
        {loading ? "Entrando..." : "Entrar na plataforma"}
      </button>
    </form>
  );
}

function AccountIcon({ logo }: { logo?: string }) {
  const [failed, setFailed] = useState(false);
  return (
    <span className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-full bg-sage-soft text-sage-strong">
      {logo && !failed ? (
        <Image src={logo} unoptimized alt="" width={48} height={48} referrerPolicy="no-referrer"
          className="size-full bg-white object-contain" onError={() => setFailed(true)} />
      ) : <UserRound size={22} aria-hidden />}
    </span>
  );
}

function RecentLogin({ account, onForget, nextPath, loading, setLoading }: {
  account: RecentAccount;
  onForget: () => void;
  nextPath: string;
  loading: boolean;
  setLoading: (value: boolean) => void;
}) {
  const password = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  return (
    <Dialog.Root open={open} onOpenChange={(value) => { if (!loading) setOpen(value); }}>
      <div className="mb-3 flex items-center justify-between gap-3">
        <p className="text-sm font-medium">Continuar com</p>
        <button type="button" onClick={onForget} disabled={loading}
          className="text-xs text-muted-foreground hover:text-foreground hover:underline">
          Esquecer conta
        </button>
      </div>
      <Dialog.Trigger disabled={loading} className="group flex w-full cursor-pointer items-center gap-4 rounded-2xl border border-primary/25 bg-card p-4 text-left shadow-sm transition hover:border-primary/60 hover:bg-sage-soft/40 focus-visible:ring-2 focus-visible:ring-ring">
        <AccountIcon logo={account.logo} />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold">{account.organization}</span>
          <span className="mt-0.5 block truncate text-sm text-muted-foreground">{account.email}</span>
        </span>
        <ChevronRight size={18} className="shrink-0 text-sage-strong transition-transform group-hover:translate-x-0.5" />
      </Dialog.Trigger>
      <div className="my-6 flex items-center gap-3 text-xs text-muted-foreground before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">
        ou use outra conta
      </div>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/45 backdrop-blur-sm" />
        <Dialog.Viewport className="fixed inset-0 z-50 grid place-items-center p-4">
          <Dialog.Popup initialFocus={password} className="relative max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-3xl border border-border bg-background p-6 shadow-xl outline-none sm:p-8">
            <Dialog.Close className="icon-button absolute top-5 right-5" aria-label="Fechar" disabled={loading}>
              <X size={17} />
            </Dialog.Close>
            <AccountIcon logo={account.logo} />
            <Dialog.Title className="font-display mt-5 text-3xl font-semibold tracking-tight wrap-anywhere">{account.organization}</Dialog.Title>
            <Dialog.Description className="mt-1 mb-7 text-sm text-muted-foreground wrap-anywhere">{account.email}</Dialog.Description>
            <CredentialsForm nextPath={nextPath} email={account.email} passwordRef={password} loading={loading} setLoading={setLoading} />
          </Dialog.Popup>
        </Dialog.Viewport>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function LoginForm({ nextPath, showRecent }: { nextPath: string; showRecent: boolean }) {
  const [loading, setLoading] = useState(false);
  const [forgotten, setForgotten] = useState(false);
  const recent = useSyncExternalStore(subscribeRecentAccount, readRecentAccount, () => null);
  const account = showRecent && !forgotten ? parseRecentAccount(recent) : null;

  function forget() {
    forgetRecentAccount();
    setForgotten(true);
  }

  return (
    <div className="mt-8">
      {account && <RecentLogin key={account.email} account={account} onForget={forget}
        nextPath={nextPath} loading={loading} setLoading={setLoading} />}
      <CredentialsForm nextPath={nextPath} loading={loading} setLoading={setLoading} />
    </div>
  );
}
