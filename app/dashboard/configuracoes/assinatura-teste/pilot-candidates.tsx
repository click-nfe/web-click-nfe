"use client";

import { Search, Users } from "lucide-react";
import { useState } from "react";
import { formatCnpj } from "@/lib/client-display";
import { testEndpoint } from "@/lib/use-sign-test";

const labels = {
  eligible: "Compatível com o teste", other_issuer: "Outra certificadora",
  unknown: "Sem XML correspondente", inactive: "Sem certificado ativo",
  expired: "Certificado vencido", different_holder: "CNPJ diferente",
  invalid: "Validação não aprovada", unavailable: "Listas da AC indisponíveis",
};
type Candidate = {
  name: string; cnpj: string; issuer: string | null; until: string | null; status: keyof typeof labels;
};
type Inventory = { items: Candidate[]; checked_at: string; icp_ready: boolean };

export function PilotCandidates({ creating, canSelect, onSelect }: {
  creating: boolean; canSelect: boolean; onSelect: (cnpj: string) => void;
}) {
  const [data, setData] = useState<Inventory>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const count = data?.items.filter(item => item.status === "eligible").length ?? 0;
  const unknown = data?.items.some(item => item.status === "unknown");

  async function check() {
    setBusy(true);
    setError(false);
    setData(undefined);
    try {
      const response = await fetch(testEndpoint + "?view=candidates", { cache: "no-store", redirect: "error" });
      if (!response.ok) throw new Error();
      const result = await response.json();
      if (!Array.isArray(result?.items)) throw new Error();
      setData(result);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  return <section className="surface-card mt-5 p-6 sm:p-8" aria-busy={busy}>
    <div className="flex flex-wrap items-center justify-between gap-4">
      <h2 className="flex items-center gap-3 text-xl font-semibold"><Users size={21} />Clientes para o teste com A1</h2>
      <button type="button" className="button button-secondary" disabled={busy} onClick={check}>
        <Search size={16} />{busy ? "Consultando…" : data ? "Atualizar consulta" : "Consultar clientes"}
      </button>
    </div>
    <p className="mt-3 max-w-3xl text-sm leading-6 text-muted-foreground">
      A Click compara o cadastro de produção com o certificado público de uma nota assinada.
      A consulta não abre o A1 nem gera convites. O teste exige o CNPJ exato do estabelecimento.
    </p>
    {error && <p className="mt-4 text-sm text-destructive" role="alert">Não foi possível consultar os clientes. Tente novamente.</p>}
    {data && <>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-2 text-sm" role="status">
        <strong>{!data.items.length ? "Nenhum cliente ativo com certificado cadastrado em produção."
          : !data.icp_ready ? "Listas ICP-Brasil indisponíveis. Atualize a consulta antes de escolher um cliente."
          : "Compatibilidade confirmada: " + count + " de " + data.items.length}</strong>
        <span className="text-muted-foreground">{new Date(data.checked_at).toLocaleString("pt-BR")}</span>
      </div>
      {unknown && <p className="mt-2 text-sm leading-6">Sem um XML que corresponda ao certificado atual, a emissora fica
        por confirmar. Use a cópia pública .cer ou .crt na seção abaixo quando as listas estiverem disponíveis.</p>}
      {count > 0 && !creating && <p className="mt-2 text-sm">Encerre ou revogue o teste anterior para selecionar outro CNPJ.</p>}
      <ul className="mt-3 max-h-[32rem] divide-y divide-border overflow-y-auto">
        {data.items.map(item => <li key={item.cnpj}
          className="grid items-center gap-3 border-t border-border py-4 text-sm [overflow-wrap:anywhere] md:grid-cols-[1.2fr_1fr_13rem]">
          <div><p className="font-semibold">{item.name}</p>
            <p className="mt-1 text-muted-foreground">{formatCnpj(item.cnpj)}</p></div>
          <div><p>{item.issuer || "Emissora não identificada"}</p>
            {item.until && <p className="mt-1 text-muted-foreground">Validade: {new Date(item.until).toLocaleDateString("pt-BR")}</p>}</div>
          <div className="flex flex-wrap items-center gap-2 md:justify-end">
            <span className={item.status === "eligible" ? "rounded-full bg-sage-soft px-3 py-1 font-semibold text-sage-strong" : "text-muted-foreground"}>
              {labels[item.status]}
            </span>
            {item.status === "eligible" && canSelect && <button type="button" className="button button-secondary"
              onClick={() => onSelect(item.cnpj)}>Usar este CNPJ</button>}
          </div>
        </li>)}
      </ul>
    </>}
  </section>;
}
