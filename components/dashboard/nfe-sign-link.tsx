"use client";

import { Copy, Link2, Ban, LockKeyhole } from "lucide-react";
import { useEffect, useState } from "react";
import useSWR from "swr";
import { bffClient, bffErrorMessage, bffFetcher } from "@/lib/bff/client";

type Invite = { id: string; xml_id: string; expires_at: string };
type Status = { enabled: boolean; signed: boolean; pending: Invite | null; transmission_ready: boolean; blocked_reason?: string | null; production?: boolean };
type Secret = Invite & { token: string; code: string };

export function NfeSignLink({ draftId, xmlId, disabled, onReserved, onSigned }: {
  disabled: boolean; onReserved: (xml: string, active: boolean) => void;
  draftId: string; xmlId: string; onSigned: () => Promise<void>;
}) {
  const url = "/api/nfe-drafts/" + draftId + "/sign-link";
  const [secret, setSecret] = useState<Secret>();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const { data, mutate, error } = useSWR<Status>(url, bffFetcher, {
    refreshInterval: state => state?.pending ? 10000 : 0,
    onSuccess: state => {
      if (state.signed) void onSigned().catch(() => setNotice("Nota assinada. Atualize a página."));
      if (!state.pending) setSecret(undefined);
    },
  });

  const current = data?.pending?.xml_id === xmlId ? data.pending : null;
  const allowed = data?.enabled && (data.transmission_ready || data.production === false);
  const reserved = Boolean(current || busy || data?.signed);
  useEffect(() => {
    onReserved(xmlId, reserved);
    return () => onReserved(xmlId, false);
  }, [onReserved, xmlId, reserved]);

  async function change(action: "create" | "revoke") {
    if (!data || busy || disabled || (action === "create" && !allowed)) return;
    if (data.pending && !window.confirm("O link atual deixará de funcionar. Deseja continuar?")) return;
    setBusy(true); setNotice("");
    try {
      const response = await bffClient.post(url, action === "create"
        ? { action, xml_id: xmlId } : { action, id: data.pending?.id });
      const result: Secret | undefined = action === "create" ? response.data : undefined;
      setSecret(result);
      // Credentials stay only in this component, never in the shared SWR cache.
      const pending = result ? { id: result.id, xml_id: xmlId, expires_at: result.expires_at } : null;
      await mutate({ ...data, pending }, { revalidate: false });
      if (!result) setNotice("Link revogado.");
    } catch (err) {
      setNotice(bffErrorMessage(err));
      await mutate();
    } finally { setBusy(false); }
  }

  async function copy(value: string, message: string) {
    try { await navigator.clipboard.writeText(value); setNotice(message); }
    catch { setNotice("Selecione e copie o texto manualmente."); }
  }

  if (!data && error) return <button type="button" className="button button-ghost mt-2" onClick={() => mutate()}>Tentar consultar convite novamente</button>;
  if (!data) return <p className="mt-3 text-sm text-muted-foreground">Consultando assinatura por link…</p>;
  if (data.signed) return <p role="status" className="mt-3 text-sm">{notice || "Assinatura recebida. Atualizando a nota…"}</p>;
  const visible = allowed && secret && secret.id === current?.id ? secret : null;
  const link = visible ? window.location.origin + "/assinar#" + visible.token : "";

  return (
    <div className="mt-4 space-y-3 rounded-2xl border border-border bg-muted/30 p-4 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2 font-semibold"><Link2 size={17} />Assinatura por link</p>
        {!allowed && <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground"><LockKeyhole size={14} />Indisponível</span>}
      </div>
      {!allowed ? (
        <p>{data.blocked_reason || "Aguardando a liberação do e-CNPJ transmissor da Click."} O cliente poderá assinar com o próprio A1, sem cadastrá-lo na Click.</p>
      ) : current ? (
        <p role="status">Aguardando assinatura até {new Date(current.expires_at).toLocaleTimeString("pt-BR")}. Acompanhe por aqui.</p>
      ) : (
        <p>O cliente assina esta NF-e no próprio dispositivo, sem cadastrar o A1 na Click. O link vale por 30 minutos e só pode ser usado uma vez.</p>
      )}
      {allowed && <p className="text-muted-foreground">A assinatura encerra a edição. {data.transmission_ready ? "A transmissão é feita separadamente na etapa 9." : "Ambiente de homologação, sem transmissão."}</p>}
      {current && allowed && !visible && <p>O código anterior não pode ser recuperado. Se necessário, gere outro convite.</p>}
      {visible && (
        <>
          <p>Envie o link e o código por canais diferentes. Eles só aparecem nesta tela até você sair.</p>
          <div className="flex flex-wrap items-center gap-2">
            <input aria-label="Link do cliente" className="field-input min-w-0 flex-1" readOnly value={link} />
            <button type="button" className="button button-secondary" onClick={() => copy(link, "Link copiado.")}><Copy size={16} />Copiar link</button>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <strong className="font-mono text-lg tracking-wider">{visible.code}</strong>
            <button type="button" className="button button-secondary" onClick={() => copy(visible.code, "Código copiado.")}><Copy size={16} />Copiar código</button>
          </div>
        </>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="button" className="button button-primary" disabled={busy || disabled || !allowed} onClick={() => change("create")}>
          {current ? "Gerar novo link" : "Gerar link de assinatura"}
        </button>
        {current && <button type="button" className="button button-secondary" disabled={busy || disabled} onClick={() => change("revoke")}>
          <Ban size={15} />Revogar link
        </button>}
      </div>
      {notice && (!notice.endsWith(" copiado.") || visible) && <p role="status">{notice}</p>}
    </div>
  );
}
