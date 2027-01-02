"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft, ArrowRight, Check, CheckCircle2, ClockAlert, Download, Eye, EyeOff,
  FileCode2, FileKey2, FileSignature, FileText, KeyRound, ShieldCheck,
} from "lucide-react";
import { LinkCountdown, SigningFeedback } from "./signing-feedback";
import styles from "./signature.module.css";
import { inspect, signLocally, type Review } from "@/lib/local-nfe-sign";
import { formatCnpj } from "@/lib/client-display";

type Action = "review" | "preview" | "xml" | "complete";

export function SignatureReview({ rehearsal = false }: { rehearsal?: boolean }) {
  const token = useRef("");
  const input = useRef<HTMLInputElement>(null);
  const password = useRef<HTMLInputElement>(null);
  const [code, setCode] = useState("");
  const [data, setData] = useState<Review & { deadline: number }>();
  const [busy, setBusy] = useState(false);
  const [approved, setApproved] = useState(false);
  const [phase, setPhase] = useState<"signing" | "verified" | "done" | null>(null);
  const done = phase === "done";
  const [expired, setExpired] = useState(false);
  const [pilotDone, setPilotDone] = useState(false);
  const [error, setError] = useState("");
  const [signing, setSigning] = useState(false);
  const [hasFile, setHasFile] = useState(false);
  const [reveal, setReveal] = useState(false);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const info = data && inspect(data);

  const changeStep = useCallback((next: boolean) => {
    setSigning(next);
    setApproved(false);
    setReveal(false);
    setHasFile(false);
    setError("");
  }, []);

  const expire = useCallback(() => {
    token.current = "";
    setCode("");
    setData(undefined);
    setExpired(true);
    changeStep(false);
  }, [changeStep]);

  useEffect(() => {
    if (phase !== "verified") return;
    const timer = window.setTimeout(() => {
      setData(undefined);
      setPhase("done");
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [phase]);

  useEffect(() => {
    if (!data && !done && !expired) return;
    titleRef.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [data, signing, done, expired]);
  const pilot = rehearsal && data?.mode === "a1";

  useEffect(() => {
    if (!token.current) {
      token.current = location.hash.slice(1);
      history.replaceState(history.state, "", location.pathname);
    }
  }, []);

  async function act(action: Action) {
    if (busy || phase || expired) return;
    if (data && Date.now() >= data.deadline) return expire();
    setError("");
    setBusy(true);
    if (action === "complete") setPhase("signing");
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
          setHasFile(false); setReveal(false);
          if (password.current) password.current.value = "";
          if (input.current) input.current.value = "";
        }
      }
      // Preparing the proof can outlast the invitation. Never submit a new request after expiry.
      if (data && Date.now() >= data.deadline) {
        setPhase(null);
        return expire();
      }
      const response = await fetch("/api/sign-links/" + (rehearsal ? "test-" : "") + action, {
        method: "POST", cache: "no-store", credentials: "omit", redirect: "error",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: token.current, code, ...proof }),
        signal: AbortSignal.timeout(50000),
      });
      if (!response.ok) {
        if (response.status === 403) {
          setCode(""); setData(undefined); changeStep(false);
        }
        const result = await response.json().catch(() => null);
        throw new Error(result?.message || "Consulte a situação da nota com o operador.");
      }
      if (action === "review") {
        const review: Review = await response.json();
        if (rehearsal) await (await import("@/lib/test-nfe-sign")).checkSample(review);
        else {
          if (review.mode) throw new Error("Confira o convite de emissão com o operador.");
          inspect(review);
        }
        // Keep the original expiry on both steps, even on a device with a skewed clock.
        const now = Date.now();
        const server = Date.parse(response.headers.get("Date") ?? "");
        const skew = Number.isFinite(server) && Math.abs(now - server) > 3000 ? now - server : 0;
        const deadline = Date.parse(review.expires_at) + skew;
        if (!Number.isFinite(deadline) || deadline <= now) return expire();
        setData({ ...review, deadline });
      } else if (action === "complete") {
        if ((await response.json()).signed !== true) throw new Error("Confirme o resultado com o operador.");
        // An in-flight signature may be accepted before expiry but acknowledged just after it.
        setPilotDone(pilot); setPhase("verified"); setCode(""); token.current = "";
      } else {
        const file = await response.blob();
        if (!data || Date.now() >= data.deadline) return expire();
        const url = URL.createObjectURL(file);
        const a = document.createElement("a");
        a.href = url;
        a.download = (rehearsal ? "Teste-" : "Previa-") + (action === "xml" ? "NFe.xml" : "DANFE.pdf");
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 30000);
      }
    } catch (err) {
      setPhase(null);
      setError(err instanceof Error && err.name === "Error" ? err.message : "Conexão interrompida. Confirme o resultado com o operador.");
    } finally {
      setBusy(false);
    }
  }

  const heading = done ? (rehearsal ? "Teste concluído" : "Assinatura concluída")
    : expired ? "Link expirado" : !info ? "Acesse sua nota" : signing ? (rehearsal ? "Assine a amostra" : "Assine sua nota") : "Confira a nota";
  const step = done ? 3 : !info ? 0 : signing ? 2 : 1;
  const needsA1 = !rehearsal || pilot;
  const message = error && <p className={styles.error} role="alert">{error}</p>;

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <div className={styles.brand}><Image src="/click-nfe-logo.webp" width={40} height={40} alt="" unoptimized />click nfe</div>
        {step > 0 && <ol className={styles.steps} aria-label="Etapas da assinatura">
          {["Conferir nota", "Assinar", "Confirmação"].map((title, index) => (
            <li key={title} aria-current={step === index + 1 ? "step" : undefined}
              className={step >= index + 1 ? styles.active : undefined}>
              <span>{step > index + 1 || done ? <Check size={16} aria-hidden /> : index + 1}</span>
              {title}
            </li>
          ))}
        </ol>}
        <div className={styles.context}>
          <span className={styles.tag}>
            {rehearsal ? "Teste · Sem valor fiscal" : info?.test ? "Homologação" : "Assinatura de NF-e"}
          </span>
          {data && phase !== "verified" && <LinkCountdown deadline={data.deadline} onExpire={expire} />}
        </div>
      </header>
      <div className={styles.shell} aria-busy={busy}>
        <section className={step === 0 || done ? styles.compact : styles.card}>
          {(!info || done) && <div className={styles.seal}>
            {done ? <CheckCircle2 size={38} aria-hidden /> : expired ? <ClockAlert size={32} aria-hidden /> : <KeyRound size={32} aria-hidden />}
          </div>}
          <h1 ref={titleRef} tabIndex={-1}>{heading}</h1>
          {done ? (
            <div role="status">
              <p className={styles.subtitle}>{pilotDone
                ? "A Click verificou o A1 e a assinatura, informou o resultado ao operador e descartou o XML assinado."
                : rehearsal ? "A Click verificou a assinatura e o XML da amostra. O operador já pode baixar o resultado."
                : "A Click verificou a assinatura e guardou a nota assinada. O operador já pode conferir o XML."}</p>
              <div className={styles.hint}><ShieldCheck aria-hidden size={21} />
                <p>{rehearsal ? "Nada foi enviado à SEFAZ." : "A assinatura não envia a nota à SEFAZ. A transmissão fica a cargo do operador."} Você pode fechar esta página.</p>
              </div>
            </div>
          ) : expired ? (
            <p role="alert" className={styles.subtitle}>O tempo para assinar terminou. Solicite um novo link ao operador.</p>
          ) : !info || !data ? (
            <form onSubmit={e => { e.preventDefault(); if (code.length === 8 && !busy) void act("review"); }}>
              <p className={styles.subtitle}>Digite a senha de 8 dígitos para acessar a nota</p>
              <label className={styles.label}>Senha de acesso
                <input className={styles.code} autoComplete="one-time-code" inputMode="numeric" placeholder="00000000"
                  maxLength={8} value={code} disabled={busy} onChange={e => setCode(e.target.value.replace(/\D/g, ""))} />
              </label>
              {message}
              <button className={styles.primary} type="submit" disabled={busy || code.length !== 8}>
                {busy ? "Conferindo…" : "Acessar NF-e"}<ArrowRight size={18} aria-hidden />
              </button>
              <p className={styles.foot}>{rehearsal ? "Esta é uma nota fictícia. Não haverá envio à SEFAZ." : "Nunca compartilhe o arquivo A1 ou a senha com o operador."}</p>
            </form>
          ) : (
            <>
              <p className={styles.subtitle}>{signing ? needsA1 ? "Use o e-CNPJ A1 do estabelecimento indicado na nota." : "Seu navegador vai criar um certificado fictício para este teste."
                : "Revise os dados e baixe a prévia do DANFE antes de continuar."}</p>
              <div className={styles.document}>
                <div className={styles.total}>
                  <div><span>{info.test ? "Homologação" : "Produção"} · XML v{data.version}</span>
                    <strong>NF-e nº {info.number} · Série {info.series}</strong></div>
                  <div><span>Total da nota</span><strong>{info.amount}</strong></div>
                </div>
                <dl>
                  <div><dt>Emitente</dt><dd>{info.name}</dd></div>
                  <div><dt>CNPJ</dt><dd>{formatCnpj(info.cnpj)}</dd></div>
                  {!signing && <>
                    <div><dt>Fornecedor</dt><dd>{info.supplier}</dd></div>
                    <div><dt>Chave de acesso</dt><dd className={styles.key}>{data.key.match(/.{4}/g)?.join(" ")}</dd></div>
                  </>}
                </dl>
              </div>
              {!signing ? (
                <>
                  <div className={styles.downloads}>
                    <button disabled={busy} onClick={() => act("preview")}><FileText size={19} />Prévia do DANFE<Download size={16} /></button>
                    <button disabled={busy} onClick={() => act("xml")}><FileCode2 size={19} />XML sem assinatura<Download size={16} /></button>
                  </div>
                  {message}
                  <button className={styles.primary} disabled={busy} onClick={() => changeStep(true)}>
                    Ir para assinatura <ArrowRight size={18} aria-hidden />
                  </button>
                </>
              ) : (
                <>
                  {needsA1 && <>
                    <div className={styles.hint}><ShieldCheck size={21} aria-hidden />
                      <div>A Click NFe recebe a assinatura da nota e o certificado público. Seu arquivo A1 e sua senha ficam neste dispositivo.
                        {pilot && <p><b>A1 real em nota fictícia.</b> O XML assinado será descartado. Não há envio à SEFAZ.</p>}
                        {data.issuers?.length ? <details><summary>Certificadoras disponíveis</summary>{data.issuers.join(", ")}</details> : null}
                      </div>
                    </div>
                    <label className={styles.file}>
                      <input type="file" aria-label="Certificado A1" accept=".pfx,.p12" ref={input} disabled={busy}
                        onChange={e => setHasFile(Boolean(e.target.files?.length))} />
                      <FileKey2 aria-hidden size={24} />
                      <span><b>{hasFile ? "Certificado A1 selecionado" : "Selecionar certificado A1"}</b><small>{hasFile ? "Clique para trocar o arquivo" : "Arquivo .pfx ou .p12 de até 2 MB"}</small></span>
                    </label>
                    <label className={styles.label} htmlFor="pass">Senha do certificado</label>
                    <div className={styles.password}>
                      <input id="pass" type={reveal ? "text" : "password"} autoComplete="off" autoCapitalize="off"
                        spellCheck={false} ref={password} disabled={busy} />
                      <button aria-label={reveal ? "Ocultar senha" : "Mostrar senha"} type="button" onClick={() => setReveal(v => !v)}>
                        {reveal ? <EyeOff size={19} /> : <Eye size={19} />}
                      </button>
                    </div>
                  </>}
                  <label className={styles.confirm}>
                    <input type="checkbox" checked={approved} disabled={busy} onChange={e => setApproved(e.target.checked)} />
                    <span>{pilot ? "Conferi o CNPJ e autorizo o uso do meu A1 apenas para assinar esta amostra sem valor fiscal."
                      : rehearsal ? "Conferi a amostra e quero testar a assinatura." : "Conferi os dados e autorizo a assinatura desta NF-e. A transmissão à SEFAZ será feita separadamente."}</span>
                  </label>
                  {message}
                  <div className={styles.actions}>
                    <button className={styles.primary} disabled={!approved || busy || (needsA1 && !hasFile)} onClick={() => act("complete")}>
                      <FileSignature size={18} />{busy ? "Assinando…" : pilot ? "Assinar amostra com A1" : rehearsal ? "Assinar nota de teste" : "Assinar esta NF-e"}
                    </button>
                    <button className={styles.back} disabled={busy} onClick={() => changeStep(false)}><ArrowLeft size={17} />Voltar</button>
                  </div>
                </>
              )}
            </>
          )}
        </section>
      </div>
      {(phase === "signing" || phase === "verified") && <SigningFeedback verified={phase === "verified"} />}
    </main>
  );
}
