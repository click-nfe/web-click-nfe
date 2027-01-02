"use client";

import { ArrowLeft, CheckCircle2, Copy, Download, ExternalLink, FileSignature, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useDashboardSession } from "@/components/dashboard/dashboard-session-context";
import { testEndpoint, useSignTest } from "@/lib/use-sign-test";
import { PilotCheck } from "./pilot-check";

const labels = {
  pending: "Aguardando assinatura", expired: "Convite expirado",
  blocked: "Convite bloqueado", signed: "Assinatura verificada",
};
const time = (date: string) => new Date(date).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });

export default function SigningTest() {
  const { user } = useDashboardSession();
  const admin = user.access_tags.includes("admin");
  const { data, error, isLoading, mutate } = useSignTest(admin, user.id, true);
  const [secret, setSecret] = useState<{ id: string; code: string; link: string }>();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const invite = data?.invite;
  const pending = invite?.status === "pending";
  const ready = invite?.status === "signed";
  const current = pending && secret?.id === invite?.id ? secret : undefined;

  async function act(action: "create" | "clear" | "revoke" | "download") {
    if (!data || busy) return;
    setBusy(true);
    setNotice("");
    try {
      const res = await fetch(testEndpoint, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, id: invite?.id ?? null }), cache: "no-store", redirect: "error",
      });
      if (!res.ok) throw new Error((await res.json().catch(() => null))?.message || "Confira o estado do teste.");
      if (action === "download") {
        if (!res.headers.get("content-type")?.includes("application/xml")) throw new Error("XML indisponível.");
        const a = document.createElement("a");
        a.href = URL.createObjectURL(await res.blob());
        a.download = "Teste-Click-assinado.xml";
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 30000);
        return;
      }
      const result = await res.json();
      setSecret(action === "create" ? {
        id: result.invite.id, link: location.origin + "/assinar/teste#" + result.token, code: result.code,
      } : undefined);
      await mutate({ ...data, invite: result.invite }, { revalidate: false });
    } catch (e) {
      setNotice(e instanceof Error && e.name === "Error" ? e.message : "Confira a conexão e atualize o teste.");
      await mutate();
    } finally {
      setBusy(false);
    }
  }

  async function copy(value: string, what: string) {
    try {
      await navigator.clipboard.writeText(value);
      setNotice(what + " copiado.");
    } catch { setNotice("Selecione e copie o conteúdo manualmente."); }
  }

  if (isLoading) return <p role="status">Conferindo o ambiente…</p>;
  if (!admin || error || !data?.enabled) return <div className="surface-card p-6">
    <p>Teste de assinatura indisponível para esta sessão.</p>
    <Link className="button button-secondary mt-4" href="/dashboard/configuracoes">Voltar às configurações</Link>
  </div>;

  return <div className="mx-auto max-w-5xl">
    <Link href="/dashboard/configuracoes" className="flex w-fit items-center gap-2 text-sm"><ArrowLeft size={16} /> Configurações</Link>
    <p className="eyebrow mt-7">Ambiente de teste</p>
    <h1 className="mt-2 font-display text-4xl font-semibold tracking-tight">Assinatura por link</h1>
    <p className="mt-3 max-w-2xl text-muted-foreground">Experimente o fluxo do cliente com uma nota fictícia. O teste não reserva numeração e não envia nada à SEFAZ.</p>
    <div className="mt-7 grid items-start gap-5 lg:grid-cols-[1fr_18rem]">
      <section className="surface-card min-w-0 p-6 sm:p-8" aria-busy={busy}>
        <div className="flex items-center gap-3">
          <div className="rounded-full bg-sage-soft p-3 text-sage-strong">{ready ? <CheckCircle2 /> : <FileSignature />}</div>
          <h2 aria-live="polite" className="text-xl font-semibold">{invite ? labels[invite.status] : "Convite de teste"}</h2>
        </div>
        {!invite && <p className="mt-4 text-muted-foreground">Gere um link e um código de oito dígitos. Você pode abrir a tela do cliente em outra aba ou testar em outro dispositivo.</p>}
        {pending && invite && <p className="mt-4 text-sm">Válido até {time(invite.expires_at)}. Este painel acompanha a assinatura automaticamente.</p>}
        {current && <div className="mt-5 space-y-4">
          <label className="block text-sm font-semibold">Link do cliente
            <input className="field-input mt-2 w-full font-normal" value={current.link} readOnly onFocus={e => e.target.select()} />
          </label>
          <div className="flex flex-wrap gap-2">
            <button className="button button-secondary" onClick={() => copy(current.link, "Link")}><Copy size={16} />Copiar link</button>
            <a className="button button-primary" target="_blank" rel="noopener noreferrer" href={current.link}>Abrir como cliente<ExternalLink size={16} /></a>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-sage-soft p-4 text-sage-strong">
            <div><p className="text-sm">Código de acesso</p><strong className="select-all font-mono text-2xl tracking-widest">{current.code}</strong></div>
            <button className="button button-secondary" onClick={() => copy(current.code, "Código")}><Copy size={16} />Copiar código</button>
          </div>
          <p className="text-sm text-muted-foreground">Se compartilhar, envie o código por outro canal. O link e o código só ficam visíveis nesta aba até recarregar.</p>
        </div>}
        {pending && !current && <p className="mt-4">O código não pode ser recuperado. Para receber outro, encerre este teste e gere um novo convite.</p>}
        {invite?.status === "blocked" && <p className="mt-4">Cinco tentativas incorretas. Gere um novo convite para recomeçar.</p>}
        {ready && invite?.signed_at && <p className="mt-4">A assinatura e a estrutura do XML foram verificadas em {time(invite.signed_at)}. Baixe a amostra antes de encerrar o teste.</p>}
        <div className="mt-6 flex flex-wrap gap-3">
          {!pending && !ready && <button className="button button-primary" disabled={busy || !data.icp_ready} onClick={() => act("create")}>
            <FileSignature size={17} />{invite ? "Gerar novo convite" : "Gerar convite de teste"}
          </button>}
          {ready && <button className="button button-primary" disabled={busy} onClick={() => act("download")}><Download size={17} />Baixar XML assinado</button>}
          {invite && <button className="button button-secondary" disabled={busy} onClick={() => act(pending ? "revoke" : "clear")}>{pending ? "Revogar convite" : "Encerrar e apagar teste"}</button>}
        </div>
        <p role="status" className="mt-3 text-sm">{notice}</p>
      </section>
      <aside className="surface-card p-6">
        <p className="eyebrow">Amostra</p>
        <h2 className="mt-3 text-lg font-semibold">NF-e nº 1 · Série 77</h2>
        <p className="mt-1 text-sm text-muted-foreground">Paraná · R$ 100,00</p>
        <div className="my-5 border-t border-border" />
        <p className="flex items-center gap-2 font-semibold"><ShieldCheck size={20} />Listas ICP-Brasil</p>
        <p className="mt-2 text-sm">{data.icp_ready ? "Leitura validada pela API." : "Indisponíveis. Verifique o atualizador antes de assinar."}</p>
        {data.icp_ready && data.icp && <p className="mt-2 text-sm text-muted-foreground">
          Conjunto válido até {time(data.icp.expires_at)}.
        </p>}
        {!data.icp_ready && <button className="button button-secondary mt-3" onClick={() => mutate()}>Verificar de novo</button>}
        <p className="mt-4 text-sm leading-6 text-muted-foreground">O certificado temporário é criado no navegador e não pertence à ICP-Brasil. A validação do A1 de um cliente exige um teste separado.</p>
      </aside>
    </div>
    {data.icp_ready && data.icp && <PilotCheck profile={data.icp} key={data.icp.generation} />}
  </div>;
}
