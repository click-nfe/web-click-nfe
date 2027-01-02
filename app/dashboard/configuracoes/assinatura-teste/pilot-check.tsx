"use client";

import { useState } from "react";
import { BadgeCheck, ChevronDown, FileCheck2, Info, Laptop } from "lucide-react";
import type { TrustSummary } from "@/lib/use-sign-test";
import { inspectPublicFile, type Inspection } from "@/lib/inspect-pilot-certificate";

const time = (value: string) => new Date(value).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "medium" });

export function PilotCheck({ profile }: { profile: TrustSummary }) {
  const [inspection, setInspection] = useState<Inspection>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function check(file: File) {
    setBusy(true);
    setError("");
    setInspection(undefined);
    try {
      setInspection(await inspectPublicFile(file, profile));
    } catch (err) {
      setError(err instanceof Error && err.name === "Error" ? err.message : "Não foi possível abrir este arquivo.");
    } finally {
      setBusy(false);
    }
  }

  return <section className="surface-card mt-5 min-w-0 p-6 sm:p-8" aria-labelledby="pilot-title">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-xl font-semibold" id="pilot-title">Conferir a certificadora do piloto</h2>
      <span className="inline-flex items-center gap-2 rounded-full bg-sage-soft px-3 py-1 text-xs font-semibold text-sage-strong">
        <Laptop size={15} /> Somente neste navegador
      </span>
    </div>
    <p className="mt-3 max-w-3xl text-sm leading-6 text-muted-foreground">
      Selecione a cópia pública do certificado da empresa (.cer ou .crt) para comparar a emissora com o perfil da Click.
      O arquivo fica neste dispositivo. Não use o .pfx, o .p12 ou a senha.
    </p>
    <div className="mt-4 flex flex-wrap items-center gap-3">
      <label className="button button-secondary relative cursor-pointer overflow-hidden focus-within:outline-2 focus-within:outline-primary">
        <FileCheck2 size={17} />{busy ? "Conferindo…" : "Escolher certificado público"}
        <input type="file" accept=".cer,.crt" disabled={busy} className="absolute inset-0 w-full cursor-pointer opacity-0"
          onChange={e => {
            const file = e.currentTarget.files?.[0];
            e.currentTarget.value = "";
            if (file) void check(file);
          }} />
      </label>
      {(inspection || error) && <button className="button button-secondary" onClick={() => {
        setError(""); setInspection(undefined);
      }}>Limpar resultado</button>}
    </div>
    <div role="status">
      {error && <p className="mt-4 text-sm text-destructive">{error}</p>}
      {inspection && <div className="mt-5 rounded-2xl border border-border p-4 text-sm">
        <p className="flex items-center gap-2 font-semibold">{inspection.match
          ? <BadgeCheck className="shrink-0 text-sage-strong" size={19} /> : <Info className="shrink-0" size={19} />}
          {inspection.message}</p>
        <p className="mt-2 [overflow-wrap:anywhere]">Emitido por: {inspection.issuer}</p>
        <p>Válido até: {time(inspection.until)}</p>
        <p className="mt-2 text-muted-foreground">Esta conferência não verifica a revogação individual, o vínculo com o CNPJ ou o uso da chave privada. Nenhuma nota foi assinada.</p>
      </div>}
    </div>
    <details className="group mt-6 border-t border-border pt-4">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-sm font-semibold">
        Listas de revogação validadas ({profile.lists.length})<ChevronDown size={17} className="transition-transform group-open:rotate-180" />
      </summary>
      <p className="mt-2 text-xs text-muted-foreground">Geração {profile.generation} · Horários locais do dispositivo</p>
      <ul className="mt-3 divide-y divide-border">
        {profile.lists.map(row => <li key={row.name} className="grid gap-2 py-3 text-sm sm:grid-cols-[1.5fr_1fr_1fr]">
          <div className="min-w-0 [overflow-wrap:anywhere]"><p className="font-semibold">{row.name}</p>
            <p className="text-xs text-muted-foreground">{row.records.toLocaleString("pt-BR")} registros</p></div>
          <div><p className="text-xs text-muted-foreground">Emissão da lista</p>{time(row.issued_at)}</div>
          <div><p className="text-xs text-muted-foreground">Próxima atualização da AC</p>{time(row.next_update)}</div>
        </li>)}
      </ul>
    </details>
  </section>;
}
