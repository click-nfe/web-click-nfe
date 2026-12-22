"use client";

import { ChevronRight, FileCode2, FilePenLine, FileSignature, FileText, Hash, Radio } from "lucide-react";
import { useState } from "react";
import useSWR from "swr";
import { useDashboardSession } from "@/components/dashboard/dashboard-session-context";
import { DraftNumberSheet } from "@/components/dashboard/nfe-child-xml";
import type { NfeDocumentPlanState, NfeDraftSummary, NfeSefazStatus } from "@/lib/api/import-process";
import type { NfeNumberSequence } from "@/lib/api/nfe-number-sequence";
import { bffFetcher } from "@/lib/bff/client";
import {
  authorizedDanfeUrl, authorizedNfeUrl, danfePreviewUrl, nfeDocumentPlanUrl,
  nfeDraftXmlDownloadUrl, nfeSefazUrl, unnumberedDanfePreviewUrl, unnumberedDraftXmlUrl,
} from "@/lib/bff/import-process";
import { fileStage } from "@/lib/nfe-file-stage";

export type ShortcutProps = {
  processId: string;
  snapshotId?: string;
  sequences: NfeNumberSequence[];
  activeSequence?: NfeNumberSequence;
  configure: () => void;
  onRefresh: () => Promise<unknown>;
};

function LatestFiles({ draft, status }: { draft: NfeDraftSummary; status?: NfeSefazStatus }) {
  const file = fileStage(draft, status);
  if (file.kind === "none") return <p className="text-xs text-muted-foreground">{file.label}</p>;
  const official = file.kind === "authorized";
  const signed = file.kind === "signed";
  const Icon = official || (signed && file.label !== "Assinada") ? Radio : signed ? FileSignature : FilePenLine;
  const xml = official ? authorizedNfeUrl(draft.id) : file.kind === "working" ? unnumberedDraftXmlUrl(draft.id) : nfeDraftXmlDownloadUrl(draft.id, file.id);
  const pdf = official ? authorizedDanfeUrl(draft.id) : file.kind === "working" ? unnumberedDanfePreviewUrl(draft.id) : danfePreviewUrl(draft.id, file.id);
  const link = "flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-border px-2 py-2.5 text-xs font-semibold hover:border-primary/40 hover:bg-muted";
  return <>
    <p className={`mb-3 flex items-center gap-2 text-xs font-medium ${official ? "text-sage-strong" : signed && file.label !== "Assinada" ? "text-amber-700 dark:text-amber-300" : "text-muted-foreground"}`}>
      <Icon size={15} aria-hidden />{file.label}
    </p>
    <div className="flex gap-2">
      <a href={xml} className={link} title={official ? "XML autorizado" : signed ? "XML assinado" : "XML de trabalho"}>
        <FileCode2 size={16} className="text-sage-strong" /> XML
      </a>
      {file.pdf && <a href={pdf} className={link} title={official ? "DANFE autorizada" : "Prévia da DANFE sem valor fiscal"}>
        <FileText size={16} className="text-red-600 dark:text-red-300" /> PDF
      </a>}
    </div>
    {!official && file.pdf && <p className="mt-2 text-[0.7rem] leading-4 text-muted-foreground">DANFE sem valor fiscal</p>}
  </>;
}

export function NfeShortcuts({ processId, snapshotId, sequences, activeSequence, configure, onRefresh }: ShortcutProps) {
  const { user } = useDashboardSession();
  const admin = user.access_tags.includes("admin");
  const [selection, setSelection] = useState("");
  const [editingId, setEditingId] = useState("");
  const [notice, setNotice] = useState("");
  const [refreshFailed, setRefreshFailed] = useState(false);
  const plan = useSWR<NfeDocumentPlanState>(snapshotId ? nfeDocumentPlanUrl(processId, snapshotId) : null, bffFetcher);
  const documents = plan.data?.plan?.documents ?? [];
  const current = documents.find(row => row.id === selection) ?? documents[0];
  const draft = current?.draft;
  const { data: status, error } = useSWR<NfeSefazStatus>(draft?.signed_xml ? nfeSefazUrl(draft.id) : null, bffFetcher);
  const canReplace = admin && draft && !["authorized", "cancelled", "transmitted"].includes(draft.status)
    && (!draft.signed_xml || (!error && (status?.status === "signed" ||
      (status?.status === "rejected" && status.rejection_code === "539"))));
  const editable = draft ? (!draft.number || canReplace) : admin && !plan.error && !plan.isLoading && !current;
  const title = draft
    ? draft.number ? `Série ${draft.series} · Nº ${draft.number}` : "Definir série e número"
    : plan.error ? "Plano indisponível" : plan.isLoading ? "Carregando…" : current ? "Gere o rascunho na etapa 6"
    : activeSequence ? `Sequência · Série ${activeSequence.series}` : "Configurar sequência";

  return <>
    <section className="border-t border-border py-4">
      <h3 className="mb-2 text-xs font-medium text-muted-foreground">Numeração da NF-e</h3>
      {documents.length > 1 && <select aria-label="Selecionar NF-e filha" className="field-input mb-2 h-9 px-2 text-xs"
        value={current.id} onChange={event => { setSelection(event.target.value); setNotice(""); }}>
        {documents.map(doc => <option value={doc.id} key={doc.id}>Filha {doc.ordinal} · {doc.foreign_supplier?.name || doc.exporter_code || doc.exporter_key}</option>)}
      </select>}
      <button type="button" disabled={!editable} className="flex w-full items-center gap-1.5 rounded-xl bg-muted/70 p-2.5 text-left text-xs font-semibold enabled:cursor-pointer enabled:hover:bg-sage-soft"
        onClick={() => { setNotice(""); if (draft) setEditingId(draft.id); else configure(); }}>
        <Hash size={14} className="shrink-0 text-sage-strong" />{title}
        {editable && <ChevronRight size={14} className="ml-auto shrink-0" />}
      </button>
      {notice && (refreshFailed || !draft?.latest_xml) && <p role="status" className="mt-2 text-xs text-sage-strong">{notice}</p>}
    </section>
    <section className="border-t border-border pt-4">
      <h3 className="mb-2 text-xs font-medium text-muted-foreground">Últimos arquivos</h3>
      {draft ? <LatestFiles draft={draft} status={status} /> : <p className="text-xs text-muted-foreground">Nenhum arquivo gerado.</p>}
    </section>
    {draft && editingId === draft.id && <DraftNumberSheet document={current} sequences={sequences}
      onClose={() => setEditingId("")}
      onSaved={async () => {
        setEditingId("");
        const [result] = await Promise.allSettled([plan.mutate(), onRefresh()]);
        setRefreshFailed(result.status === "rejected");
        setNotice(result.status === "rejected" ? "Reserva salva. Atualize a página." :
          draft.validation_errors?.length ? "Reserva salva. Revise a etapa 6." : "Reserva salva. Gere o XML na etapa 7.");
      }} />}
  </>;
}
