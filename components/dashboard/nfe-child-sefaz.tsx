"use client";

import { AlertTriangle, Download, LoaderCircle, Radio, RefreshCw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import useSWR, { useSWRConfig } from "swr";
import Link from "next/link";
import { billingPath, billingUrl } from "@/lib/billing";

import { useDashboardSession } from "@/components/dashboard/dashboard-session-context";
import { NfeCorrections } from "@/components/dashboard/nfe-corrections";
import { NfeSectionHeader } from "@/components/dashboard/nfe-section-header";
import type { NfeDocumentPlan, NfePlannedDocument, NfeSefazStatus, SefazEnvironment } from "@/lib/api/import-process";
import { bffErrorMessage, bffFetcher } from "@/lib/bff/client";
import { authorizedDanfeUrl, authorizedNfeUrl, checkNfeConnection, nfeSefazUrl, reconcileNfe, transmitNfe } from "@/lib/bff/import-process";

const environments = { homologacao: "Homologação", producao: "Produção" };
type ConnectionResult = { available: boolean; message: string };

function supplierName(document: NfePlannedDocument) {
  return document.foreign_supplier?.name || document.foreign_supplier?.legal_name || document.exporter_code || `NF-e filha ${document.ordinal}`;
}

function SefazChild({ document, onChange }: { document: NfePlannedDocument; onChange: () => Promise<unknown> }) {
  const draft = document.draft;
  const draftId = draft?.id;
  const { user, organization } = useDashboardSession();
  const { mutate: refresh } = useSWRConfig();
  const { data, error, mutate } = useSWR<NfeSefazStatus>(draft?.signed_xml ? nfeSefazUrl(draft.id) : null, bffFetcher, {
    revalidateOnFocus: true,
  });
  const [busy, setBusy] = useState(false);
  const [autoBusy, setAutoBusy] = useState(false);
  const [visibilityTick, setVisibilityTick] = useState(0);
  const [checkCount, setCheckCount] = useState(0);
  const onChangeRef = useRef(onChange);
  useEffect(() => { onChangeRef.current = onChange; }, [onChange]);
  const [actionError, setActionError] = useState<string | null>(null);
  const [checks, setChecks] = useState<Partial<Record<SefazEnvironment, ConnectionResult>>>({});
  const [checking, setChecking] = useState<SefazEnvironment | null>(null);
  const isAdmin = user.access_tags.includes("admin");
  const status = data?.status ?? "not_signed";
  const canTransmit = isAdmin && data?.enabled && status === "signed" && !busy && !autoBusy && !checking;
  const pending = ["submission_pending", "submitted", "processing"].includes(status);
  const canReconcile = isAdmin && data?.enabled && pending && !busy && !autoBusy;

  useEffect(() => {
    const onVisible = () => { if (window.document.visibilityState === "visible") setVisibilityTick((value) => value + 1); };
    window.document.addEventListener("visibilitychange", onVisible);
    return () => window.document.removeEventListener("visibilitychange", onVisible);
  }, []);

  useEffect(() => {
    if (!draftId || !isAdmin || !data?.enabled || !pending || busy || autoBusy || checkCount >= 6) return;
    const delays = [5000, 10000, 15000, 30000, 60000, 60000];
    const timer = window.setTimeout(async () => {
      if (window.document.visibilityState === "hidden") return;
      setCheckCount((count) => count + 1);
      setAutoBusy(true);
      try {
        const result = await reconcileNfe(draftId);
        setActionError(null);
        await mutate(result, false);
        await onChangeRef.current();
        await refresh([billingUrl, organization.id]);
      } catch (cause) {
        setActionError(bffErrorMessage(cause));
        await mutate();
      } finally {
        setAutoBusy(false);
      }
    }, delays[checkCount]);
    return () => window.clearTimeout(timer);
  }, [draftId, isAdmin, data?.enabled, pending, busy, autoBusy, mutate, refresh, organization.id, visibilityTick, checkCount]);

  async function testConnection(environment: SefazEnvironment) {
    if (!draftId || checking || busy || autoBusy) return;
    setChecking(environment);
    try {
      const result = await checkNfeConnection(draftId, environment);
      const time = new Date().toLocaleTimeString("pt-BR");
      setChecks((previous) => ({ ...previous, [environment]: {
        available: result.code === "107",
        message: `${time} · cStat ${result.code} · ${result.message}`,
      } }));
    } catch (cause) {
      setChecks((previous) => ({ ...previous, [environment]: {
        available: false, message: bffErrorMessage(cause),
      } }));
    } finally {
      setChecking(null);
    }
  }

  async function run(action: "transmit" | "reconcile") {
    if (!draft) return;
    if (action === "transmit" && !window.confirm(`Transmitir a NF-e nº ${draft.number}, série ${draft.series}, à SEFAZ de PRODUÇÃO?\n${supplierName(document)}\nChave: ${draft.access_key}\n\nEsta operação pode autorizar uma nota fiscal real. Confirme que nenhum outro emissor autorizou ou está transmitindo esta operação.`)) return;
    setBusy(true);
    setActionError(null);
    try {
      if (action === "transmit") await transmitNfe(draft.id);
      else await reconcileNfe(draft.id);
    } catch (cause) {
      setActionError(bffErrorMessage(cause));
    } finally {
      await Promise.allSettled([mutate(), onChange(), refresh([billingUrl, organization.id])]);
      setBusy(false);
    }
  }

  return (
    <article className="rounded-2xl border border-border p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="font-semibold">NF-e filha {document.ordinal} · {supplierName(document)}</p>
          <p className="mt-1 break-all text-xs text-muted-foreground">Chave: {draft?.access_key || "aguardando"}</p>
          <p className="mt-2 text-sm">{!draft?.signed_xml ? "Aguardando assinatura" : !data ? "Consultando situação..." : status === "authorized" ? "Autorizada pela SEFAZ" : status === "rejected" ? "Rejeitada pela SEFAZ" : status === "denied" ? "Uso denegado pela SEFAZ" : status === "signed" ? "Assinada, aguardando transmissão" : "Resultado pendente de consulta"}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canTransmit ? <button type="button" className="button button-primary" onClick={() => void run("transmit")}><Radio size={16} /> Transmitir à SEFAZ</button> : null}
          {canReconcile ? <button type="button" className="button button-secondary" onClick={() => void run("reconcile")}><RefreshCw size={16} /> Consultar resultado</button> : null}
          {draft && status === "authorized" ? <a className="button button-secondary" href={authorizedNfeUrl(draft.id)}><Download size={16} /> XML autorizado</a> : null}
          {draft && status === "authorized" && data?.authorized_xml_version_id ? <a className="button button-secondary" href={authorizedDanfeUrl(draft.id)}><Download size={16} /> DANFE autorizado</a> : null}
        </div>
      </div>
      {draft && status === "authorized" && data?.authorized_xml_version_id ? (
        <NfeCorrections key={draft.id} draftId={draft.id} isAdmin={isAdmin} />
      ) : null}
      {actionError?.includes("Saldo insuficiente") && (
        <Link href={billingPath} className="button button-secondary mt-3">Ver planos e créditos</Link>
      )}
      {busy || autoBusy ? <p className="mt-3 flex items-center gap-2 text-sm"><LoaderCircle className="animate-spin" size={16} /> {autoBusy ? "Consultando resultado na SEFAZ..." : "Aguardando retorno..."}</p> : null}
      {pending && checkCount >= 6 && !autoBusy ? <p className="mt-3 text-sm text-amber-800 dark:text-amber-300">Acompanhamento automático pausado. Use Consultar resultado para verificar novamente.</p> : null}
      {isAdmin && draft?.signed_xml && status === "signed" ? (
        <section className="mt-4 rounded-xl border border-border p-4">
          <h4 className="font-semibold">Testar conexão com a SEFAZ</h4>
          <p className="mt-1 text-sm text-muted-foreground">
            A Click verifica o XML localmente e consulta o serviço com o certificado A1, sem enviar a nota.
            O código 107 indica serviço em operação. A NF-e continua aguardando transmissão.
          </p>
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            {(["homologacao", "producao"] as const).map((env) => (
              <div key={env}>
                <button type="button" className="button button-secondary" disabled={!!checking || busy || autoBusy}
                  onClick={() => void testConnection(env)}>
                  {checking === env ? <LoaderCircle className="animate-spin" size={16} /> : <RefreshCw size={16} />}
                  Consultar serviço · {environments[env]}
                </button>
                <p role="status" className={`mt-2 text-sm ${checks[env]?.available ? "text-emerald-800 dark:text-emerald-300" : "text-destructive"}`}>
                  {checking === env ? null : checks[env]?.message}
                </p>
              </div>
            ))}
          </div>
        </section>
      ) : null}
      {data?.receipt_number ? <p className="mt-3 text-sm">Recibo: <span className="font-mono">{data.receipt_number}</span></p> : null}
      {data?.protocol_number ? <p className="mt-3 text-sm">Protocolo: <span className="font-mono">{data.protocol_number}</span></p> : null}
      {data?.last_response_code && !data.rejection_code ? <p className="mt-3 text-sm">SEFAZ {data.last_response_code}: {data.last_response_message}</p> : null}
      {data?.rejection_code ? <p className="mt-3 text-sm text-destructive">Rejeição {data.rejection_code}: {data.rejection_reason}</p> : null}
      {data?.next_action ? <p className="mt-3 rounded-xl border border-border bg-muted/30 p-3 text-sm" role="status">{data.next_action}</p> : null}
      {data?.last_error ? <p className="mt-3 text-sm text-amber-800 dark:text-amber-300">{data.last_error}</p> : null}
      {error || actionError ? <p className="mt-3 text-sm text-destructive" role="alert">{actionError || bffErrorMessage(error)}</p> : null}
      {data?.attempts?.length ? <details className="mt-4 text-xs text-muted-foreground"><summary className="cursor-pointer">Histórico de consultas e tentativas</summary><ul className="mt-2 space-y-1">{data.attempts.map((attempt, index) => <li key={`${attempt.started_at}-${index}`}>{new Date(attempt.started_at).toLocaleString("pt-BR")} · {attempt.operation} · {attempt.status} {attempt.response_code ? `· ${attempt.response_code} ${attempt.response_message || ""}` : ""}</li>)}</ul></details> : null}
    </article>
  );
}

export function NfeChildSefazPanel({ plan, onChange }: { plan: NfeDocumentPlan; onChange: () => Promise<unknown> }) {
  return (
    <section id="transmissao-nfe" data-unlocked={plan.progress.all_signed} className="surface-card mt-6 scroll-mt-56 lg:scroll-mt-40">
      <NfeSectionHeader step={9} title="Transmissão e autorização SEFAZ" summary="Uma NF-e real por filha, com protocolo individual" />
      <div className="space-y-4 p-5 sm:p-7">
        <p className="flex items-start gap-2 rounded-2xl border border-amber-400/35 bg-amber-500/5 p-4 text-sm text-amber-800 dark:text-amber-300"><AlertTriangle size={18} className="shrink-0" />Cada transmissão pode autorizar uma NF-e real. O painel acompanha o recibo ou a chave automaticamente após o envio e mostra as orientações da SEFAZ. O sistema bloqueia um segundo envio automático.</p>
        {!plan.progress.all_signed ? <p className="text-sm text-muted-foreground">Assine todas as NF-e filhas na etapa 8 antes de iniciar a transmissão.</p> : null}
        {plan.documents.map((document) => <SefazChild key={document.draft?.signed_xml?.id || document.draft?.id || document.id} document={document} onChange={onChange} />)}
        <p className="text-xs text-muted-foreground">Após a autorização, baixe o XML com protocolo e o DANFE em PDF da NF-e filha. A prévia da etapa 8 continua identificada como sem valor fiscal.</p>
      </div>
    </section>
  );
}
