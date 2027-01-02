"use client";

import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Download, FileSignature, ShieldCheck } from "lucide-react";
import { inspect, signLocally, type Review } from "@/lib/local-nfe-sign";
import { formatCnpj } from "@/lib/client-display";

type Action = "review" | "preview" | "xml" | "complete";

export function SignatureReview({ rehearsal = false }: { rehearsal?: boolean }) {
  const token = useRef("");
  const input = useRef<HTMLInputElement>(null);
  const password = useRef<HTMLInputElement>(null);
  const [code, setCode] = useState("");
  const [data, setData] = useState<Review>();
  const [busy, setBusy] = useState(false);
  const [approved, setApproved] = useState(false);
  const [done, setDone] = useState(false);
  const [pilotDone, setPilotDone] = useState(false);
  const [error, setError] = useState("");
  const info = data && inspect(data);
  const pilot = rehearsal && data?.mode === "a1";

  useEffect(() => {
    if (!token.current) {
      token.current = location.hash.slice(1);
      history.replaceState(history.state, "", location.pathname);
    }
  }, []);

  useEffect(() => {
    if (!data) return;
    const timer = setTimeout(() => {
      setData(undefined);
      setCode("");
      setApproved(false);
      setError("Convite expirado. Solicite outro link ao operador.");
    }, Math.max(0, Date.parse(data.expires_at) - Date.now()));
    return () => clearTimeout(timer);
  }, [data]);

  async function act(action: Action) {
    setError("");
    setBusy(true);
    try {
      if (!/^[\w-]{43}$/.test(token.current)) throw new Error("Abra novamente o link completo recebido do operador.");
      let proof: { cert: string; signature: string } | undefined;
      if (action === "complete" && rehearsal && !pilot) {
        if (!data || !approved) throw new Error("Confira a amostra.");
        proof = await (await import("@/lib/test-nfe-sign")).signSample(data);
      } else if (action === "complete") {
        const file = input.current?.files?.[0];
        if (!file || !data || !approved || !password.current) throw new Error("Confira a NF-e e selecione o arquivo A1.");
        try {
          const sign = pilot ? (await import("@/lib/test-nfe-sign")).signPilot : signLocally;
          proof = await sign(data, file, password.current.value);
        } finally {
          if (password.current) password.current.value = "";
          if (input.current) input.current.value = "";
        }
      }
      const response = await fetch("/api/sign-links/" + (rehearsal ? "test-" : "") + action, {
        method: "POST", cache: "no-store", credentials: "omit", redirect: "error",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: token.current, code, ...proof }),
        signal: AbortSignal.timeout(50000),
      });
      if (!response.ok) {
        if (response.status === 403) {
          setCode(""); setData(undefined); setApproved(false);
        }
        const result = await response.json().catch(() => null);
        throw new Error(result?.message || "Consulte a situação da nota com o operador.");
      }
      if (action === "review") {
        const review: Review = await response.json();
        if (rehearsal) await (await import("@/lib/test-nfe-sign")).checkSample(review);
        else inspect(review);
        setData(review);
      } else if (action === "complete") {
        if (!(await response.json()).signed) throw new Error("Confirme o resultado com o operador.");
        setPilotDone(pilot); setDone(true); setData(undefined); setCode(""); token.current = "";
      } else {
        const url = URL.createObjectURL(await response.blob());
        const a = document.createElement("a");
        a.href = url;
        a.download = (rehearsal ? "Teste-" : "Previa-") + (action === "xml" ? "NFe.xml" : "DANFE.pdf");
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 30000);
      }
    } catch (err) {
      setError(err instanceof Error && err.name === "Error" ? err.message : "Conexão interrompida. Confirme o resultado com o operador.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-2xl px-4 py-10 sm:py-16">
      <div className="mb-7 flex items-center gap-3 font-display text-2xl font-bold">
        <FileSignature aria-hidden className="text-primary" />click nfe
      </div>
      <section className="surface-card p-6 sm:p-9" aria-busy={busy}>
        <p className="mb-2 text-xs font-bold tracking-widest text-primary">{rehearsal ? "TESTE DE ASSINATURA · SEM VALOR FISCAL" : "ASSINATURA DE NF-e"}</p>
        {done ? (
          <div role="status">
            <CheckCircle2 className="my-4 text-primary" size={36} />
            <h1 className="font-display text-3xl font-bold">{rehearsal ? "Teste concluído" : "Assinatura concluída"}</h1>
            <p className="mt-3">{pilotDone
              ? "O A1 e a assinatura foram verificados. A Click descartou o XML assinado e informou o resultado ao operador. Nada foi enviado à SEFAZ."
              : rehearsal ? "A Click verificou a assinatura e o XML da amostra. O operador já pode baixar o resultado. Nada foi enviado à SEFAZ." : "O operador já pode conferir a nota. A autorização pela SEFAZ é uma etapa separada."}</p>
          </div>
        ) : !info || !data ? (
          <>
            <h1 className="font-display text-3xl font-bold">{rehearsal ? "Confira a nota de teste" : "Confira sua nota"}</h1>
            <p className="mt-3 text-muted-foreground">Digite o código de oito dígitos enviado pelo operador. {rehearsal ? "Confira na próxima tela se o teste usa um certificado fictício ou o A1 da sua empresa. Não haverá envio à SEFAZ." : "Não compartilhe seu certificado nem a senha."}</p>
            <label className="field-label mt-6 block">Código de acesso
              <input className="field-input mt-2 tracking-widest" autoComplete="one-time-code" inputMode="numeric"
                maxLength={8} value={code} disabled={busy} onChange={e => setCode(e.target.value.replace(/\D/g, ""))} />
            </label>
            <button className="button button-primary mt-5 w-full" onClick={() => act("review")} disabled={busy || code.length !== 8}>
              {busy ? "Conferindo…" : "Acessar NF-e"}
            </button>
          </>
        ) : (
          <>
            <h1 className="font-display text-3xl font-bold">NF-e nº {info.number} · Série {info.series}</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              {info.test ? "Homologação · Sem valor fiscal" : "Produção"} · XML v{data.version} · Link válido até {new Date(data.expires_at).toLocaleTimeString("pt-BR")}
            </p>
            <dl className="my-5 space-y-3 rounded-2xl border border-border p-4 text-sm">
              {[["Emitente", info.name], ["CNPJ", formatCnpj(info.cnpj)], ["Fornecedor", info.supplier],
                ["Total da nota", info.amount], ["Chave", data.key]].map(([key, value]) => (
                <div key={key} className="flex flex-wrap justify-between gap-1">
                  <dt className="text-muted-foreground">{key}</dt><dd className="min-w-0 font-semibold [overflow-wrap:anywhere]">{value}</dd>
                </div>
              ))}
            </dl>
            <div className="flex flex-wrap gap-2">
              <button className="button button-secondary" disabled={busy} onClick={() => act("preview")}><Download size={16} />Prévia do DANFE</button>
              <button className="button button-secondary" disabled={busy} onClick={() => act("xml")}><Download size={16} />XML sem assinatura</button>
            </div>
            {rehearsal && !pilot ? (
              <div className="my-5 flex items-start gap-2 rounded-2xl bg-sage-soft p-4 text-sm text-sage-strong">
                <ShieldCheck size={20} className="shrink-0" />
                <p>O navegador vai gerar um certificado fictício para este teste. Você não precisa do seu A1. A amostra não será transmitida à SEFAZ.</p>
              </div>
            ) : <>
              <div className="my-5 flex items-start gap-2 rounded-2xl bg-sage-soft p-4 text-sm text-sage-strong">
                <ShieldCheck size={20} className="shrink-0" />
                <div>
                  {pilot && <p className="mb-2 font-bold">A1 real · Nota fictícia, sem envio à SEFAZ</p>}
                  <p>O arquivo A1 e a senha ficam neste computador. A Click recebe a assinatura e o certificado público para montar o XML assinado.</p>
                  {pilot && <p className="mt-2">Use o e-CNPJ A1 do estabelecimento acima. O XML assinado é descartado após a conferência.</p>}
                  {pilot && <p className="mt-2 text-sm">Emissoras disponíveis: {data.issuers?.join(", ") ?? "AC SERPRO RFB v5"}.</p>}
                </div>
              </div>
              <label className="field-label block">Certificado A1 (.pfx ou .p12)
                <input className="field-input mt-2 text-sm" type="file" accept=".pfx,.p12" ref={input} disabled={busy} />
              </label>
              <label className="field-label mt-4 block">Senha do certificado
                <input className="field-input mt-2" type="password" autoComplete="off" ref={password} disabled={busy} />
              </label>
            </>}
            <label className="mt-5 flex items-start gap-3 text-sm">
              <input className="mt-1" type="checkbox" checked={approved} disabled={busy} onChange={e => setApproved(e.target.checked)} />
              {pilot ? "Conferi o CNPJ e autorizo usar meu A1 apenas para assinar esta amostra sem valor fiscal."
                : rehearsal ? "Conferi a amostra e quero testar a assinatura." : "Conferi os dados e autorizo a assinatura desta NF-e. A nota ainda não será transmitida à SEFAZ."}
            </label>
            <button className="button button-primary mt-5 w-full" disabled={!approved || busy} onClick={() => act("complete")}>
              <FileSignature size={18} />{busy ? "Aguarde…" : pilot ? "Assinar amostra com A1" : rehearsal ? "Assinar nota de teste" : "Assinar esta NF-e"}
            </button>
          </>
        )}
        {error && <p role="alert" className="mt-4 text-sm text-destructive">{error}</p>}
      </section>
    </main>
  );
}
