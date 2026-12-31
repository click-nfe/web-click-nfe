"use client";

import { useState } from "react";
import { Calculator, CheckCircle2 } from "lucide-react";
import type { NfeDraftDetail, NfeDraftItem } from "@/lib/api/import-process";
import { parsePrReference, type PrCommand } from "@/lib/pr-reconciliation";
import { bffErrorMessage, apiFieldErrors } from "@/lib/bff/client";
import { updateNfeDraft } from "@/lib/bff/import-process";

type Props = {
  detail: NfeDraftDetail;
  dirty: boolean;
  busy: boolean;
  setBusy: (value: boolean) => void;
  onSaved: (message: string) => Promise<void>;
};

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
function money(value: unknown) { return brl.format(Number(value)); }
function obj(value: unknown) { return (value ?? {}) as Record<string, unknown>; }
function tax(row: NfeDraftItem) { return obj(row.tax_payload?.icms); }

function Change({ from, to }: { from: unknown; to: unknown }) {
  return <td className="whitespace-nowrap px-2 py-2 text-right tabular-nums">
    {money(from) === money(to) ? money(to) :
      <><span className="text-muted-foreground">{money(from)} → </span><strong>{money(to)}</strong></>}
  </td>;
}

function Comparison({ before, after }: { before: NfeDraftDetail; after: NfeDraftDetail }) {
  const totals = obj(before.draft.fiscal_payload.totals);
  const next = obj(after.draft.fiscal_payload.totals);
  const match = new Map(after.items.map(row => [row.id, row]));
  const moved = obj(after.draft.fiscal_payload.pr_reconciliation).thc_moved;
  return <>
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {[["CIF", "products_value"], ["Base do ICMS", "icms_base"], ["ICMS", "icms_value"], ["Total da nota", "invoice_value"]].map(([label, key]) =>
        <div key={key} className="rounded-xl border border-border bg-background p-3">
          <div className="font-medium">{label}</div><span className="text-muted-foreground">{money(totals[key])} → </span>
          <strong className="block text-base">{money(next[key])}</strong>
        </div>)}
    </div>
    <p>Proposta: redistribuir <strong>{money(moved)}</strong> do THC entre os itens.
      As despesas permanecem em <strong>{money(next.other_value)}</strong>. Confira os valores antes de aplicar.</p>
    <div className="max-h-72 overflow-auto rounded-xl border border-border">
      <table className="w-full text-xs">
        <thead className="sticky top-0 bg-background"><tr>{["Item DUIMP", "CIF", "Despesas", "Base ICMS", "ICMS"].map(label =>
          <th key={label} className="px-2 py-3 text-right">{label}</th>)}</tr></thead>
        <tbody>{before.items.map(row => {
          const target = match.get(row.id)!;
          return <tr key={row.id} className="border-t border-border">
            <th scope="row" className="px-2 text-right">{row.duimp_item_number}</th>
            <Change from={row.product_value} to={target.product_value} />
            <Change from={row.other_value} to={target.other_value} />
            <Change from={tax(row).base} to={tax(target).base} />
            <Change from={tax(row).value} to={tax(target).value} />
          </tr>;
        })}</tbody>
      </table>
    </div>
  </>;
}

export function PrReconciliation({ detail, busy, setBusy, dirty, onSaved }: Props) {
  const [input, setInput] = useState("");
  const [reason, setReason] = useState("");
  const [preview, setPreview] = useState<NfeDraftDetail | null>(null);
  const [error, setError] = useState("");
  const { draft, items } = detail;
  const fiscal = draft.fiscal_payload;
  const applied = fiscal.pr_reconciliation;
  const issuer = obj(fiscal.issuer);
  const duimp = String(obj(fiscal.duimp).number ?? "");
  if (!draft.updated_at || !draft.planned_document_id || draft.number != null || draft.access_key ||
      detail.xmlVersions?.length || obj(issuer.address).state !== "PR" || String(issuer.tax_regime) !== "3" ||
      !obj(fiscal.document).include_international_costs_in_product ||
      !items.length || items.some(row => row.cfop !== "3551" || tax(row).cst !== "90" || tax(row).benefit_code)) return null;

  async function run(action: PrCommand["action"]) {
    if (dirty || busy || !draft.updated_at || (action === "apply" && !preview)) return;
    setBusy(true);
    setError("");
    try {
      const updated_at = draft.updated_at;
      const command: PrCommand = action === "undo" ? { action, updated_at, reason }
        : { action, updated_at, reference: parsePrReference(input, duimp), reason };
      const result = await updateNfeDraft(draft.id, { pr_reconciliation: command });
      if (action === "preview") {
        if (!result.draft?.fiscal_payload?.pr_reconciliation) throw new Error("Prévia indisponível. Atualize a página.");
        setPreview(result);
      } else {
        await onSaved(action === "undo" ? "Rateio anterior restaurado." : "Conciliação aplicada. Baixe as novas prévias no processo.");
      }
    } catch (err) {
      const issues = apiFieldErrors(err);
      setError(issues.length ? issues.map(i => i.message).join(" · ") :
        err instanceof Error && !("response" in err) ? err.message : bffErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return <details className="mb-6 rounded-2xl border border-border bg-muted/30 p-5 text-sm">
    <summary className="cursor-pointer font-semibold">
      {applied ? <CheckCircle2 className="inline" size={17} /> : <Calculator className="inline" size={17} />}
      {applied ? " Rateio conciliado com a GRPR" : " Conciliar com o resumo estadual e a GRPR"}
    </summary>
    <div className="mt-4 space-y-4">
      {applied ? <p>DUIMP {duimp} · {money(obj(applied).thc_moved)} redistribuídos no THC.
        Desfaça a conciliação para editar valores, despesas ou tributos. O rateio original será restaurado.</p> :
        <>
          <p>Use os totais dos documentos e os valores por item da planilha. A simulação preserva o total do THC, os demais custos e as alíquotas.</p>
          <label className="block font-medium">Referências em reais, com duas casas decimais
            <span className="mt-1 block font-normal text-muted-foreground">Primeira linha: DUIMP; CIF; base; ICMS; total da nota. Demais linhas: item; NCM; CIF; base; ICMS.</span>
            <textarea rows={5} spellCheck={false} disabled={busy} value={input} onChange={event => {
              setInput(event.target.value); setPreview(null); setError(""); setReason("");
            }} className="mt-2 block w-full rounded-xl border border-border bg-background p-3 font-mono text-xs" />
          </label>
          {!preview && <button type="button" className="button button-secondary" disabled={dirty || busy || !input.trim()}
            onClick={() => run("preview")}>Simular sem salvar</button>}
          {preview && <Comparison before={detail} after={preview} />}
        </>}
      {(!!applied || preview) && <>
        <label className="block font-medium">Justificativa para o histórico
          <textarea className="mt-2 block w-full rounded-xl border border-border bg-background p-3" maxLength={500} rows={2}
            disabled={busy} value={reason} onChange={e => setReason(e.target.value)} placeholder="Identifique os documentos conferidos (mínimo de 10 caracteres)." />
        </label>
        <button type="button" className="button button-primary" disabled={dirty || busy || reason.trim().length < 10}
          onClick={() => run(applied ? "undo" : "apply")}>{applied ? "Desfazer conciliação" : "Aplicar ao rascunho"}</button>
      </>}
      {dirty && <p role="status">Salve as alterações do editor ou atualize a página antes de conciliar.</p>}
      {error && <p role="alert" className="text-red-700 dark:text-red-300">{error}</p>}
    </div>
  </details>;
}
