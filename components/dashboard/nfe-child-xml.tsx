"use client";

import { AlertTriangle, CheckCircle2, Download, FileCode2, Hash, LoaderCircle, ShieldAlert } from "lucide-react";
import { useState, type FormEvent } from "react";
import useSWR from "swr";
import { xmlIsFresh } from "@/lib/nfe-file-stage";
import { nextDraftNumber } from "@/lib/draft-number";
import { Sheet } from "@/components/ui/sheet";
import { NfeSectionHeader } from "@/components/dashboard/nfe-section-header";
import type { NfeNumberSequence } from "@/lib/api/nfe-number-sequence";
import { routes } from "@/lib/api/routes";

import type { NfeChildXmlResult, NfeDocumentPlan, NfePlannedDocument } from "@/lib/api/import-process";
import { bffErrorMessage, bffFetcher } from "@/lib/bff/client";
import {
  assignDraftNumber,
  danfePreviewUrl,
  generateNfeChildXmls,
  nfeChildXmlBundleUrl,
  nfeDraftXmlDownloadUrl,
  unnumberedChildXmlBundleUrl,
  unnumberedDraftXmlUrl,
  unnumberedDanfePreviewUrl,
} from "@/lib/bff/import-process";

function supplierName(document: NfePlannedDocument) {
  return document.foreign_supplier?.name
    || document.foreign_supplier?.legal_name
    || document.exporter_code
    || `NF-e filha ${document.ordinal}`;
}

export function xmlIsCurrent(document: NfePlannedDocument) {
  return document.draft ? xmlIsFresh(document.draft) : false;
}

export function NfeChildXmlPanel({
  onPlanRefresh,
  clientId,
  processId,
  snapshotId,
  plan,
  onPlanChange,
  onWorkflowChange,
}: {
  onPlanRefresh: () => Promise<unknown>;
  clientId: string;
  processId: string;
  snapshotId: string;
  plan: NfeDocumentPlan;
  onPlanChange: (plan: NfeDocumentPlan) => Promise<unknown>;
  onWorkflowChange: () => Promise<unknown>;
}) {
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<NfeChildXmlResult[]>([]);
  const [selected, setSelected] = useState<NfePlannedDocument | null>(null);
  const { data: sequences, mutate: refreshSequences } = useSWR<NfeNumberSequence[]>(routes.bff.client.nfeNumberSequences(clientId), bffFetcher);
  const allDraftsReady = plan.progress.all_drafts_created
    && plan.documents.every((document) => document.draft && !(document.draft.validation_errors ?? []).length);
  const allXmlsValid = plan.documents.length > 0
    && plan.documents.every((document) => xmlIsCurrent(document) && document.draft?.latest_xml?.xsd_valid === true);
  const canNumber = plan.documents.every(({ draft }) => draft && (draft.number != null
    || nextDraftNumber(sequences ?? [], draft.series) !== null));
  const allUnnumbered = allDraftsReady && plan.documents.every((document) => !document.draft?.number && !document.draft?.access_key);

  async function generate() {
    setGenerating(true);
    setError(null);
    setResults([]);
    try {
      const response = await generateNfeChildXmls(processId, snapshotId);
      setResults(response.results);
      await onPlanChange(response.plan);
      await onWorkflowChange();
    } catch (requestError) {
      setError(bffErrorMessage(requestError));
    } finally {
      setGenerating(false);
    }
  }

  return (
    <section id="xmls-nfe" data-unlocked={allDraftsReady} className="surface-card mt-6 scroll-mt-56 lg:scroll-mt-40">
      <NfeSectionHeader step={7} title="Chaves e XMLs das NF-e filhas" summary={allUnnumbered ? "XMLs de trabalho sem numeração" : `${plan.progress.xsd_valid_count} XML(s) válidos no XSD`} actions={
        plan.progress.all_signed ? null : allUnnumbered ? (
          <div className="flex flex-wrap gap-2">
            <a className="button button-primary" href={unnumberedChildXmlBundleUrl(processId, snapshotId)}><Download size={16} /> Baixar XMLs de trabalho atualizados (.zip)</a>
            {canNumber ? <button type="button" className="button button-secondary" disabled={generating} onClick={generate}>
              {generating ? <LoaderCircle className="animate-spin" size={16} /> : <FileCode2 size={16} />}
              {generating ? "Gerando e validando..." : "Gerar XMLs numerados e validar XSD"}
            </button> : null}
          </div>
        ) : <button type="button" className="button button-primary" disabled={!allDraftsReady || !canNumber || generating} onClick={generate}>
          {generating ? <LoaderCircle className="animate-spin" size={16} /> : <FileCode2 size={16} />}
          {generating ? "Gerando e validando..." : allXmlsValid ? "Revalidar XMLs" : "Gerar e validar XMLs"}
        </button>
      } />

      <div className="space-y-4 p-5 sm:p-7">
        {!allDraftsReady ? (
          <div className="flex items-start gap-3 rounded-2xl border border-amber-400/35 bg-amber-500/5 p-4 text-sm text-amber-800 dark:text-amber-300">
            <AlertTriangle className="mt-0.5 shrink-0" size={18} />
            Gere e corrija todos os rascunhos na etapa 6 antes de baixar os XMLs de trabalho.
          </div>
        ) : (
          <div className={`flex items-start gap-3 rounded-2xl border p-4 text-sm ${allXmlsValid ? "border-primary/20 bg-sage-soft text-sage-strong" : "border-border bg-muted/35 text-muted-foreground"}`}>
            {allXmlsValid ? <CheckCircle2 className="mt-0.5 shrink-0" size={19} /> : <FileCode2 className="mt-0.5 shrink-0" size={19} />}
            <span>{allUnnumbered
              ? "Os XMLs de trabalho são montados no momento do download com os rascunhos salvos. Baixe novamente após alterar o código do item; o arquivo anterior não é atualizado. A validação XSD exige numeração."
              : allXmlsValid
              ? "Todos os XMLs individuais estão válidos no XSD."
              : `${plan.progress.xsd_valid_count} de ${plan.documents.length} XML(s) com validação XSD registrada. Confira cada resultado abaixo.`}</span>
          </div>
        )}

        <div className="rounded-2xl border border-border bg-muted/35 p-4 text-sm">
          <p className="font-semibold">XML de trabalho sem número</p>
          <p className="mt-1 text-muted-foreground">Inclui itens, tributos e dados da importação, sem nNF, chave ou validade fiscal. Você também pode baixar a prévia da DANFE para conferência. O XML não é validado no XSD e não pode ser assinado ou transmitido.</p>
          {allUnnumbered && !canNumber ? <p className="mt-2 text-muted-foreground">Para criar XMLs numerados e validar no XSD, defina a numeração nas notas abaixo.</p> : null}
        </div>

        {plan.documents.map((document) => {
          const draft = document.draft;
          const xml = draft?.latest_xml;
          const current = xmlIsCurrent(document);
          const result = results.find((item) => item.planned_document_id === document.id);
          const xsdErrors = xml?.xsd_errors ?? result?.xsd_errors ?? [];
          const valid = current && xml?.xsd_valid === true;
          return (
            <article key={document.id} className="rounded-2xl border border-border p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  {document.draft_supplier_differs && <p className="mb-2 text-sm text-amber-700 dark:text-amber-300">Este XML usa o fornecedor do rascunho. Há diferenças com a etapa 3; confira em “Configurar nota” na etapa 6.</p>}
                  <p className="font-semibold">NF-e filha {document.ordinal} · {supplierName(document)}</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {draft?.number ? `Série ${draft.series} · Número ${draft.number}` : "Numeração ainda não reservada"}
                  </p>
                </div>
                {draft && xml ? (
                  <a className="button button-secondary" href={nfeDraftXmlDownloadUrl(draft.id, xml.id)}>
                    <Download size={16} /> Baixar XML v{xml.version_number}
                  </a>
                ) : null}
                {draft && !draft.number && !draft.access_key && !(draft.validation_errors ?? []).length ? (
                  <div className="flex flex-wrap gap-2">
                    <a className="button button-secondary" href={unnumberedDraftXmlUrl(draft.id)}><Download size={16} /> Baixar XML atualizado sem número</a>
                    <a className="button button-secondary" href={unnumberedDanfePreviewUrl(draft.id)}><Download size={16} /> Prévia da DANFE sem número</a>
                  </div>
                ) : null}
                {draft && valid && xml ? (
                  <a className="button button-secondary" href={danfePreviewUrl(draft.id, xml.id)}><Download size={16} /> Prévia da DANFE</a>
                ) : null}
              </div>
              {draft?.access_key ? (
                <p className="mt-3 break-all font-mono text-xs">Chave de acesso: {draft.access_key}</p>
              ) : null}
              <div className={`mt-4 flex items-center gap-2 text-sm ${valid ? "text-sage-strong" : "text-muted-foreground"}`}>
                {valid ? <CheckCircle2 size={17} /> : <ShieldAlert size={17} />}
                <span>{!draft?.number && !draft?.access_key ? "XML de trabalho disponível no download, com os dados salvos deste rascunho" : !xml ? "XML pendente" : !current ? "XML desatualizado após edição do rascunho" : valid ? "XML não assinado válido no XSD" : xml.xsd_valid === false ? "XML reprovado no XSD" : "Validação XSD pendente"}</span>
              </div>
              {result?.message ? <p className="mt-3 text-sm text-destructive" role="alert">{result.message}</p> : null}
              {draft && !draft.number ? (
                <div className="mt-4 space-y-2">
                  <p className="text-sm text-muted-foreground">Escolha a série e o número desta nota para reservá-los antes de gerar o XML.</p>
                  <button type="button" className="button button-secondary" onClick={() => setSelected(document)}>
                    <Hash size={16} /> Definir série e número desta nota
                  </button>
                </div>
              ) : null}
              {xsdErrors.length ? (
                <ul className="mt-3 space-y-1 text-sm text-destructive">
                  {xsdErrors.map((issue, index) => <li key={index}>{issue.line ? `Linha ${issue.line}: ` : ""}{issue.message ?? "Erro de validação XSD"}</li>)}
                </ul>
              ) : null}
            </article>
          );
        })}

        {error ? <p className="text-sm text-destructive" role="alert">{error}</p> : null}
        {allXmlsValid ? (
          <a className="button button-secondary" href={nfeChildXmlBundleUrl(processId, snapshotId)}>
            <Download size={16} /> Baixar todos os XMLs (.zip)
          </a>
        ) : null}
        <p className="text-xs text-muted-foreground">Os XMLs desta etapa não são assinados. Somente os numerados e válidos no XSD podem seguir para assinatura.</p>
      </div>
      {selected?.draft ? <DraftNumberSheet key={selected.draft.id} document={selected} sequences={sequences ?? []}
        onClose={() => setSelected(null)}
        onSaved={async () => {
          setSelected(null);
          await Promise.all([refreshSequences(), onPlanRefresh(), onWorkflowChange()]);
        }} /> : null}
    </section>
  );
}

export function DraftNumberSheet({ document, sequences, onClose, onSaved }: {
  document: NfePlannedDocument;
  sequences: NfeNumberSequence[];
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const draft = document.draft!;
  const [original] = useState(draft);
  const [series, setSeries] = useState(draft.series);
  const [typed, setTyped] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const number = typed ?? String(nextDraftNumber(sequences, series) ?? "");
  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (draft.id !== original.id || draft.updated_at !== original.updated_at || draft.number !== original.number) {
      setError("A nota foi alterada. Feche este painel e confira os dados atuais.");
      return;
    }
    if (draft.number && !confirm) {
      setTyped(number);
      setConfirm(true);
      return;
    }
    setSaving(true);
    try {
      await assignDraftNumber(draft.id, series, Number(number), draft.number ? {
        number: draft.number, series: draft.series, updated_at: draft.updated_at,
      } : undefined);
      await onSaved();
    } catch (cause) {
      setConfirm(false);
      setError(bffErrorMessage(cause));
    } finally {
      setSaving(false);
    }
  }
  return <Sheet open onOpenChange={open => { if (!open && !saving) onClose(); }}
    title={`Numeração da NF-e filha ${document.ordinal}`} description={supplierName(document)}>
    <form onSubmit={submit} className="mt-6 space-y-4">
      {draft.number && (
        <p className="rounded-xl bg-muted p-4 text-sm">Reserva atual: série {draft.series} · nº {draft.number}</p>
      )}
      <fieldset className="space-y-4" disabled={confirm || saving}>
      <label className="block">Número dessa nota
        <input className="field-input mt-1" value={number} onChange={e => setTyped(e.target.value)}
          inputMode="numeric" pattern="0*[1-9][0-9]{0,8}" maxLength={9} required />
      </label>
      <label className="block">Série
        <input className="field-input mt-1" value={series} onChange={e => { setSeries(e.target.value); setTyped(null); }}
          inputMode="numeric" pattern="[0-9]{1,3}" maxLength={3} required />
      </label>
      </fieldset>
      {confirm && <div role="alert" className="space-y-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm">
        <p className="font-semibold">Substituir por série {Number(series)}, nº {Number(number)}?</p>
        <p>A Click arquivará o rascunho e os arquivos anteriores. A reserva antiga não será liberada. Confira com o fiscal se é necessário revisar a numeração anterior.</p>
        <p>O novo rascunho preserva os itens e tributos. Confira a etapa 6 e gere o XML e a prévia da DANFE na etapa 7. Assine novamente na etapa 8.</p>
        <label className="flex items-start gap-2 pt-2 font-medium">
          <input className="mt-1 accent-primary" type="checkbox" required />
          Confirmei a disponibilidade nos demais emissores e que não há outra emissão nem envio pendente para esta nota.
        </label>
      </div>}
      <p className="text-sm text-muted-foreground">Confira se esse número está livre nos outros emissores. Ao salvar, ele ficará reservado para esta nota.</p>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <div className="flex flex-wrap gap-2">
        {confirm && <button type="button" className="button button-secondary" disabled={saving} onClick={() => setConfirm(false)}>Revisar</button>}
        <button type="submit" disabled={saving || (draft.number === Number(number) && Number(draft.series) === Number(series))}
          className="button button-primary">
          {saving ? "Reservando..." : confirm ? "Confirmar troca" : draft.number ? "Revisar troca" : "Reservar número"}
        </button>
      </div>
    </form>
  </Sheet>;
}
