"use client";

import { FileCode2, FilePenLine, FileText, LoaderCircle, RefreshCw, Send } from "lucide-react";
import { useRef, useState } from "react";
import useSWR from "swr";

import { Sheet } from "@/components/ui/sheet";
import type { Correction, CorrectionAction, CorrectionHistory } from "@/lib/api/nfe-corrections";
import { bffClient, bffErrorMessage, bffFetcher } from "@/lib/bff/client";
import { nfeSefazUrl } from "@/lib/bff/import-process";

const labels = {
  pending: "Registro pendente de confirmação",
  registered: "Registrada e vinculada",
  rejected: "Rejeitada",
};

function Entry({ event, url }: { event: Correction; url: string }) {
  const file = url + "?event=" + event.id + "&format=";
  return (
    <article className="rounded-2xl border border-border p-4 text-sm">
      <p className="font-semibold">CC-e nº {event.sequence} · {labels[event.status]}</p>
      <p className="mt-1 text-xs text-muted-foreground">
        {new Date(event.registered_at ?? event.created_at).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })} (Brasília)
      </p>
      <p className="my-3 wrap-anywhere leading-6">{event.correction}</p>
      {event.code && <p className="text-muted-foreground">{event.code} · {event.message}</p>}
      {event.status === "registered" && (
        <>
          <p className="mt-1 font-medium">Protocolo: {event.protocol}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <a className="button button-secondary" href={file + "xml"}><FileCode2 size={16} /> XML da CC-e</a>
            <a className="button button-secondary" href={file + "pdf"}><FileText size={16} /> PDF da CC-e</a>
          </div>
        </>
      )}
    </article>
  );
}

type Run = (action: CorrectionAction) => Promise<void>;

function Editor({ data, busy, run }: { data: CorrectionHistory; busy: boolean; run: Run }) {
  const last = data.events.find((e) => e.status === "registered");
  const rejected = data.events[0]?.status === "rejected";
  const [editing, setEditing] = useState(!last || rejected);
  const [text, setText] = useState(data.events[0]?.correction ?? "");
  const [confirmed, setConfirmed] = useState(false);
  const message = text.trim().replace(/\s+/g, " ");
  const sequence = data.next_sequence;

  if (!sequence) return <p>Limite de 20 cartas registradas para esta NF-e.</p>;
  if (!editing) return (
    <button type="button" className="button button-secondary" onClick={() => setEditing(true)}>
      <FilePenLine size={16} /> Nova carta · sequência {sequence}
    </button>
  );

  const ready = confirmed && !busy && message.length >= 15 && message.length <= 1000 && message !== last?.correction;
  return (
    <section className="space-y-4">
      <p className="font-semibold">Carta de correção nº {sequence}</p>
      <div className="space-y-2 rounded-2xl bg-muted p-4 text-sm leading-6">
        {last && <p className="font-semibold">A nova carta substitui a anterior. Mantenha no texto todas as correções que continuam valendo.</p>}
        <p>Não altere valores, quantidades ou dados que afetem impostos, a identidade do remetente ou destinatário, nem datas de emissão ou saída.</p>
      </div>
      <label className="block text-sm font-medium">
        Texto da correção
        <textarea value={text} disabled={busy} rows={6} maxLength={1000}
          className="mt-2 w-full rounded-2xl border border-border bg-background p-4 font-normal leading-6 focus:ring-2 focus:ring-primary"
          placeholder="Identifique o campo da nota e descreva como deve constar."
          onChange={(e) => { setText(e.target.value); setConfirmed(false); }} />
        <span className="block text-right text-xs text-muted-foreground">Mínimo de 15 · {message.length}/1.000</span>
      </label>
      {message === last?.correction && <p className="text-sm text-muted-foreground">O texto ainda é igual ao da carta registrada.</p>}
      <label className="flex items-start gap-3 text-sm leading-6">
        <input type="checkbox" className="mt-1 size-4 shrink-0 accent-primary" checked={confirmed}
          disabled={busy} onChange={(e) => setConfirmed(e.target.checked)} />
        Revisei as correções e confirmo a assinatura com o A1 do emitente e o envio em produção para a NF-e nº {data.number}, série {data.series}.
      </label>
      <button type="button" className="button button-primary w-full" disabled={!ready}
        onClick={() => void run({ action: "send", access_key: data.access_key, sequence, correction: message, confirmed: true })}>
        {busy ? <LoaderCircle size={16} className="animate-spin" /> : <Send size={16} />}
        {busy ? "Aguardando a SEFAZ..." : "Assinar e enviar CC-e"}
      </button>
    </section>
  );
}

export function NfeCorrections({ draftId, isAdmin }: { draftId: string; isAdmin: boolean }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const [failure, setFailure] = useState("");
  const url = nfeSefazUrl(draftId) + "/corrections";
  const { data, error, mutate } = useSWR<CorrectionHistory>(open ? url : null, bffFetcher);
  const pending = data?.events.find((e) => e.status === "pending");

  async function run(action: CorrectionAction) {
    if (inFlight.current || !isAdmin) return;
    inFlight.current = true;
    setBusy(true);
    setFailure("");
    try {
      const response = await bffClient.post<CorrectionHistory>(url, action);
      await mutate(response.data, false);
    } catch (cause) {
      setFailure(bffErrorMessage(cause));
      await mutate().catch(() => undefined);
    } finally {
      setBusy(false);
      inFlight.current = false;
    }
  }

  return (
    <div className="mt-4 border-t border-border pt-4">
      <button className="button button-secondary" type="button" onClick={() => { setFailure(""); setOpen(true); }}>
        <FilePenLine size={16} /> Carta de correção
      </button>
      <Sheet title="Carta de correção eletrônica" open={open} onOpenChange={(value) => { if (!busy) setOpen(value); }}
        description="A carta fica vinculada à NF-e autorizada. O XML original e o DANFE permanecem os mesmos.">
        <div className="space-y-5 pt-6">
          {failure && <p role="alert" className="text-sm text-destructive">{failure}</p>}
          {error ? (
            <button type="button" className="button button-secondary" onClick={() => void mutate()}>
              <RefreshCw size={16} /> Recarregar histórico
            </button>
          ) : !data ? <p role="status">Consultando histórico...</p> : (
            <>
              <div>
                <h3 className="font-semibold">NF-e nº {data.number} · Série {data.series}</h3>
                <p className="mt-1 break-all font-mono text-xs text-muted-foreground">{data.access_key}</p>
              </div>
              {data.blocked_reason && <p className="text-sm">{data.blocked_reason}</p>}
              {pending ? (
                <div role="status" className="space-y-3 rounded-2xl border border-border p-4 text-sm">
                  <p>Resultado pendente. Consulte a SEFAZ antes de qualquer novo envio.</p>
                  {isAdmin && !data.blocked_reason && (
                    <button type="button" className="button button-secondary" disabled={busy}
                      onClick={() => void run({ action: "reconcile", id: pending.id, access_key: data.access_key })}>
                      <RefreshCw className={busy ? "animate-spin" : ""} size={16} /> {busy ? "Consultando..." : "Consultar resultado"}
                    </button>
                  )}
                </div>
              ) : isAdmin && !data.blocked_reason ? (
                <Editor key={data.access_key + (data.events[0]?.id ?? "")} data={data} busy={busy} run={run} />
              ) : null}
              {!isAdmin && <p className="text-sm">Apenas administradores podem enviar uma carta.</p>}
              <h3 className="font-semibold">Histórico de cartas</h3>
              {!data.events.length && <p className="text-sm text-muted-foreground">Nenhuma carta enviada pela Click.</p>}
              <div aria-live="polite" className="space-y-3">
                {data.events.map((event) => <Entry key={event.id} event={event} url={url} />)}
              </div>
            </>
          )}
        </div>
      </Sheet>
    </div>
  );
}
