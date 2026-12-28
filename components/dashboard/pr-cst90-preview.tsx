"use client";

import { useState } from "react";
import { Download } from "lucide-react";
import { nfeDraftUrl } from "@/lib/bff/import-process";
import { decimalInput } from "@/lib/decimal-input";

export function PrCst90Preview({ draftId, changed }: { draftId: string; changed: boolean }) {
  const [value, setValue] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function download() {
    setPending(true);
    setError("");
    try {
      const base = decimalInput(value, "Base do ICMS");
      if (!base || !/^\d{1,13}(?:\.\d{1,2})?$/.test(base) || Number(base) <= 0) {
        throw new Error("Informe o total da base com até duas casas decimais.");
      }
      const response = await fetch(`${nfeDraftUrl(draftId)}/pr-cst90-preview`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ base }),
      });
      if (!response.ok || !response.headers.get("content-type")?.includes("application/zip")) {
        const body = await response.json().catch(() => null);
        throw new Error(body?.message || body?.error || "Não foi possível gerar a prévia. Confira o rascunho.");
      }
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.download = `Simulacao-CST90-${draftId}.zip`;
      link.href = url;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 30000);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível gerar a simulação.");
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="mb-5 rounded-2xl border border-border bg-muted/30 p-5">
      <h3 className="font-semibold">Simular CST 90 a 6% · Paraná</h3>
      <p className="mt-2 text-sm text-muted-foreground">
        Compare o XML e o DANFE sem número, com 6% por dentro e no destaque, sem cBenef.
        O arquivo é só para conferência. A regra e o rascunho permanecem como estão.
      </p>
      <div className="mt-4 flex flex-wrap items-end gap-4">
        <label className="grid flex-1 gap-2 text-sm font-semibold">
          Base do ICMS no despacho (R$)
          <input className="field-input" inputMode="decimal" placeholder="Total da base" value={value}
            onChange={(event) => { setValue(event.target.value); setError(""); }}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                if (!pending && !changed && value.trim()) void download();
              }
            }} />
        </label>
        <button type="button" className="button button-primary" disabled={pending || changed || !value.trim()}
          onClick={download}>
          <Download size={16} aria-hidden />{pending ? "Gerando prévia…" : "Baixar simulação (ZIP)"}
        </button>
      </div>
      <p className="mt-3 text-sm text-muted-foreground">
        A simulação ajusta até R$ 0,01 por item na base e no total, sem alterar o ICMS de cada item.
      </p>
      {changed && <p role="status" className="mt-2 text-sm">Use o rascunho salvo. Salve ou descarte as alterações antes de simular.</p>}
      {error && <p role="alert" className="mt-2 text-sm font-semibold">{error}</p>}
    </section>
  );
}
