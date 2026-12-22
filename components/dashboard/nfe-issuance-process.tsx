"use client";

import axios from "axios";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  FileSearch,
  LoaderCircle,
  RefreshCw,
} from "lucide-react";
import Link from "next/link";
import { FormEvent, useState } from "react";
import useSWR from "swr";

import {
  ClientIssuanceReadinessPanel,
  useClientIssuanceReadiness,
} from "@/components/dashboard/client-issuance-readiness";
import { NfeContextReview } from "@/components/dashboard/nfe-context-review";
import { PortalUnicoAvailabilityBadge, PortalUnicoAvailabilityNotice, usePortalUnicoAvailability } from "@/components/dashboard/portal-unico-availability";
import { DuimpCaptureDetails } from "@/components/dashboard/duimp-capture-details";
import { NfeDocumentPlanPanel } from "@/components/dashboard/nfe-document-plan";
import { NfeRoadmap } from "@/components/dashboard/nfe-roadmap";
import { NfeSectionHeader } from "@/components/dashboard/nfe-section-header";
import { NfeNumberSequenceSheet } from "@/components/dashboard/nfe-number-sequence-sheet";
import { SimplifiedReconciliation } from "@/components/dashboard/simplified-reconciliation";
import type { ClientRecord } from "@/lib/api/client-record";
import type { ImportProcessRecord, NfeWorkflowState } from "@/lib/api/import-process";
import type { NfeNumberSequence } from "@/lib/api/nfe-number-sequence";
import { routes } from "@/lib/api/routes";
import { bffErrorMessage, bffFetcher } from "@/lib/bff/client";
import { fetchProcessDuimp, updateImportProcess } from "@/lib/bff/import-process";
import { formatCnpj } from "@/lib/client-display";
import { formatProcessDate, nextActionLabels } from "@/lib/import-process-display";

function normalizeDuimp(value: string) {
  return value.trim().toUpperCase().replace(/[\s-]/g, "");
}

function isValidDuimp(value: string) {
  return /^[0-9]{2}BR[0-9]{11}$/.test(normalizeDuimp(value));
}

function formattedDuimp(value: string) {
  const compact = normalizeDuimp(value);
  return `${compact.slice(0, -1)}-${compact.slice(-1)}`;
}

export function NfeIssuanceProcess({ processId }: { processId: string }) {
  const processUrl = routes.bff.importProcess.detail(processId);
  const workflowUrl = routes.bff.importProcess.workflowState(processId);
  const processRequest = useSWR<ImportProcessRecord>(processUrl, bffFetcher);
  const workflowRequest = useSWR<NfeWorkflowState>(workflowUrl, bffFetcher);
  const clientId = processRequest.data?.importer_id;
  const clientRequest = useSWR<ClientRecord>(clientId ? routes.bff.client.detail(clientId) : null, bffFetcher);
  const readiness = useClientIssuanceReadiness(clientId);
  const sequencesRequest = useSWR<NfeNumberSequence[]>(clientId ? routes.bff.client.nfeNumberSequences(clientId) : null, bffFetcher);
  const { data: portalAvailability } = usePortalUnicoAvailability(Boolean(workflowRequest.data && !workflowRequest.data.latest_snapshot));
  const portalUnavailable = portalAvailability?.state === "unavailable";
  const [sequenceSheetOpen, setSequenceSheetOpen] = useState(false);
  const [duimpNumber, setDuimpNumber] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [importerAccessDenied, setImporterAccessDenied] = useState(false);

  const workflow = workflowRequest.data;
  const process = processRequest.data;
  const client = clientRequest.data;
  const hasSnapshot = Boolean(workflow?.latest_snapshot);
  const portalReady = readiness.hasPortalConnection && !readiness.hasError;
  const canFetch = portalReady && !portalUnavailable;
  const currentDuimpNumber = duimpNumber || process?.duimp_number || "";

  async function submitDuimp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isValidDuimp(currentDuimpNumber)) {
      setError("Informe a DUIMP no formato 00BR0000000000-0.");
      return;
    }
    if (!canFetch) {
      setError("Valide a conexão com o Portal Único antes de consultar a DUIMP.");
      return;
    }

    setSubmitting(true);
    setError(null);
    setImporterAccessDenied(false);
    try {
      const normalized = formattedDuimp(currentDuimpNumber);
      await updateImportProcess(processId, { duimp_number: normalized, source: process?.source.toLowerCase() === "simplified" ? "simplified" : "portal_unico" });
      await fetchProcessDuimp(processId);
      setDuimpNumber(normalized);
      await Promise.all([processRequest.mutate(), workflowRequest.mutate()]);
    } catch (requestError) {
      setImporterAccessDenied(
        axios.isAxiosError(requestError) &&
        requestError.response?.data?.error === "portal_unico_importer_access_denied",
      );
      setError(bffErrorMessage(requestError));
    } finally {
      setSubmitting(false);
    }
  }

  if ((!process || !workflow) && (processRequest.isLoading || workflowRequest.isLoading || processRequest.isValidating || workflowRequest.isValidating || (!processRequest.error && !workflowRequest.error))) {
    return <div className="space-y-5" aria-label="Carregando processo"><div className="h-32 animate-pulse rounded-2xl bg-muted" /><div className="h-80 animate-pulse rounded-2xl bg-muted" /></div>;
  }

  if (!process || !workflow) {
    return (
      <div className="surface-card p-10 text-center">
        <AlertTriangle className="mx-auto text-destructive" size={30} />
        <p className="mt-4 text-sm text-destructive">{bffErrorMessage(processRequest.error ?? workflowRequest.error)}</p>
        <button type="button" className="button button-secondary mt-5" onClick={() => Promise.all([processRequest.mutate(), workflowRequest.mutate()])}>
          <RefreshCw size={16} /> Tentar novamente
        </button>
      </div>
    );
  }

  return (
    <div className="pt-14 lg:pt-0 lg:pr-60">
      <Link href="/dashboard/processos" className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground">
        <ArrowLeft size={16} /> Voltar para processos
      </Link>

      <header className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow">Emissão de NF-e</p>
          <h1 className="font-display mt-3 text-4xl font-semibold tracking-[-0.04em]">{process.reference_code}</h1>
          <p className="mt-2 text-muted-foreground">
            {client ? `${client.nome_resumido || client.razao_social} · ${formatCnpj(client.cnpj)}` : "Carregando cliente..."}
          </p>
        </div>
        <p className="text-sm text-muted-foreground">Atualizado em {formatProcessDate(process.updated_at)}</p>
      </header>

      <NfeRoadmap
        client={client?.nome_resumido || client?.razao_social}
        cnpj={client ? formatCnpj(client.cnpj) : undefined}
        duimp={workflow.latest_snapshot?.duimp_number || process.duimp_number}
        processId={processId}
        snapshotId={workflow.prerequisites.item_classification_ready && workflow.next_action !== "create_document_plan" ? workflow.latest_snapshot?.id : undefined}
        sequences={sequencesRequest.data ?? []}
        activeSequence={readiness.activeSequence}
        configure={() => setSequenceSheetOpen(true)}
        onRefresh={() => Promise.all([sequencesRequest.mutate(), workflowRequest.mutate(), readiness.refresh()])}
      />
      <div id="nfe-process-content">

        <section id="nfe-cliente" className="surface-card mt-8 scroll-mt-56 lg:scroll-mt-40">
          <NfeSectionHeader step={1} title="Cliente e configuração" summary={client?.nome_resumido || client?.razao_social || "Perfil fiscal do emitente"} />
          {clientId && !hasSnapshot ? (
            <ClientIssuanceReadinessPanel clientId={clientId} readiness={readiness} onConfigureSequence={() => setSequenceSheetOpen(true)} />
          ) : (
            <div className="p-5 text-sm text-muted-foreground sm:p-6">
              {client ? `${client.nome_resumido || client.razao_social} · ${formatCnpj(client.cnpj)}` : "Carregando cliente..."}
              <p className="mt-1">Configurações usadas na captura e na preparação da NF-e.</p>
            </div>
          )}
        </section>

      <section id="nfe-duimp" data-unlocked={canFetch || hasSnapshot} className="surface-card mt-6 scroll-mt-56 lg:scroll-mt-40">
        <NfeSectionHeader step={2} title="Capturar dados da DUIMP" summary={workflow.latest_snapshot ? workflow.latest_snapshot.duimp_number : <PortalUnicoAvailabilityBadge />} />

        {hasSnapshot && workflow.latest_snapshot ? (
          <div className="p-6 sm:p-8">
            <div className="rounded-2xl border border-primary/20 bg-sage-soft p-5 text-sage-strong">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 shrink-0" size={21} />
                <div>
                  <p className="font-semibold">DUIMP capturada com sucesso</p>
                  <p className="mt-1 font-mono text-sm">{workflow.latest_snapshot.duimp_number}</p>
                  <p className="mt-2 text-sm">
                    Próxima ação: {nextActionLabels[workflow.next_action] ?? workflow.next_action}.
                  </p>
                </div>
              </div>
              <DuimpCaptureDetails processId={processId} snapshotId={workflow.latest_snapshot.id} />
            </div>
          </div>
        ) : (
          <form onSubmit={submitDuimp} className="p-6 sm:p-8">
            {portalUnavailable ? <div className="mb-5"><PortalUnicoAvailabilityNotice /></div> : null}
            <label className="block max-w-xl">
              <span className="field-label">Número da DUIMP *</span>
              <input
                className="field-input font-mono uppercase"
                value={currentDuimpNumber}
                onChange={(event) => { setDuimpNumber(event.target.value); setError(null); setImporterAccessDenied(false); }}
                placeholder="00BR0000000000-0"
                autoCapitalize="characters"
                disabled={submitting}
              />
              <span className="mt-1.5 block text-xs text-muted-foreground">Aceitamos o número com ou sem hífen.</span>
            </label>

            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">Você pode consultar uma DUIMP já registrada ou desembaraçada para revisar os dados e configurar o processo. A consulta não transmite uma nova NF-e.</p>
            {!portalReady ? (
              <div className="mt-5 flex max-w-2xl items-start gap-3 rounded-2xl border border-amber-500/25 bg-amber-500/5 p-4 text-sm text-amber-800 dark:text-amber-300">
                <AlertTriangle className="mt-0.5 shrink-0" size={18} />
                Valide a conexão com o Portal Único para consultar a DUIMP. Perfil fiscal e sequência NF-e serão necessários somente nas etapas de emissão.
              </div>
            ) : null}
            {error ? importerAccessDenied ? (
              <div className="mt-5 flex max-w-2xl items-start gap-3 rounded-2xl border border-amber-500/25 bg-amber-500/5 p-4 text-sm text-amber-800 dark:text-amber-300" role="alert">
                <AlertTriangle className="mt-0.5 shrink-0" size={18} />
                <div><p className="font-semibold">Acesso à DUIMP não autorizado pelo Portal Único</p><p className="mt-1">{error}</p></div>
              </div>
            ) : <p className="mt-4 text-sm text-destructive" role="alert">{error}</p> : null}

            <button type="submit" className="button button-primary mt-6 min-h-12 px-6" disabled={submitting || !canFetch || !isValidDuimp(currentDuimpNumber)}>
              {submitting ? <LoaderCircle className="animate-spin" size={17} /> : <FileSearch size={17} />}
              {submitting ? "Consultando Portal Único..." : "Consultar e importar DUIMP"}
            </button>
          </form>
        )}
      </section>

      {hasSnapshot && process.source.toLowerCase() === "simplified" ? (
        <SimplifiedReconciliation processId={processId} onUpdated={() => { void workflowRequest.mutate(); }} />
      ) : null}

      {workflow.latest_snapshot && clientId ? (
        <NfeContextReview
          processId={processId}
          clientId={clientId}
          snapshotId={workflow.latest_snapshot.id}
          onWorkflowChange={() => workflowRequest.mutate()}
        />
      ) : null}

      {workflow.latest_snapshot && workflow.prerequisites.item_classification_ready && clientId ? (
        <NfeDocumentPlanPanel
          processId={processId}
          clientId={clientId}
          snapshotId={workflow.latest_snapshot.id}
          requiresRebuild={workflow.next_action === "create_document_plan" && workflow.prerequisites.has_document_plan}
          onWorkflowChange={() => workflowRequest.mutate()}
        />
      ) : null}
      </div>

      {clientId ? (
        <NfeNumberSequenceSheet
          open={sequenceSheetOpen}
          onOpenChange={setSequenceSheetOpen}
          clientId={clientId}
          sequence={readiness.activeSequence}
          onSaved={async (sequence) => {
            await readiness.setSequence(sequence);
            await sequencesRequest.mutate();
            await workflowRequest.mutate();
          }}
        />
      ) : null}
    </div>
  );
}
