"use client";

import { ArrowUpRight, Check, CircleAlert, LoaderCircle, RefreshCw, ShieldCheck } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { CreditSticker } from "@/components/dashboard/credit-sticker";
import { useDashboardSession } from "@/components/dashboard/dashboard-session-context";
import { Sheet } from "@/components/ui/sheet";
import { billingAction, dateLabel, useBilling, type Offer } from "@/lib/billing";
import { bffErrorMessage } from "@/lib/bff/client";

const suggestions: Record<string, string> = {
  team: "Para equipes que cuidam de importações todas as semanas.",
  office: "Para escritórios que atendem vários importadores em paralelo.",
  single: "Resolva uma demanda pontual sem assumir uma mensalidade.",
  five: "Para meses com poucos processos ou um pico de trabalho.",
  ten: "Para operações sazonais, com liberdade para usar aos poucos.",
};
const format = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const price = (cents: number) => format.format(cents / 100);
const quantity = (value: number) => value.toLocaleString("pt-BR") + (value === 1 ? " crédito" : " créditos");
const returned = {
  sucesso: "Você voltou da Asaas. Confira no histórico se o pagamento já foi confirmado.",
  cancelado: "Você saiu do checkout. Confira o pedido antes de iniciar outra compra.",
  expirado: "O prazo do checkout terminou. Consulte o histórico para continuar.",
};

type Selection = Offer | "cancel" | "abandon";

export default function CreditsPage() {
  const { user, organization } = useDashboardSession();
  const admin = user.access_tags.includes("admin");
  const [selection, choose] = useState<Selection | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [failure, setFailure] = useState("");
  const [refresh, setRefresh] = useState(0);
  const lock = useRef(false);
  const { data, error, mutate, isValidating } = useBilling(organization.id, refresh);

  useEffect(() => {
    const result = new URLSearchParams(window.location.search).get("retorno");
    if (!result || !Object.hasOwn(returned, result)) return;
    const first = window.setTimeout(() => {
      setNotice(returned[result as keyof typeof returned]);
      setRefresh(4000);
    }, 0);
    const stop = window.setTimeout(() => setRefresh(0), 60000);
    return () => { window.clearTimeout(first); window.clearTimeout(stop); };
  }, []);

  if (!data) return error ? (
    <div className="surface-card p-6" role="alert">
      Não foi possível consultar o saldo. <button type="button" className="button button-secondary" onClick={() => void mutate()}>Tentar novamente</button>
    </div>
  ) : <p role="status">Consultando planos e créditos...</p>;

  const { plan, pending, catalog, environment } = data;
  const sandbox = environment === "sandbox";
  const selected = typeof selection === "object" ? selection : null;
  const renewal = plan?.renews && dateLabel(plan.renews);
  const pendingOffer = catalog.find((o) => o.code === pending?.code);
  const active = plan && plan.status !== "cancelled";
  const rule = data.unit === "duimp"
    ? quantity(data.cost) + " por CNPJ emitente e DUIMP. Todas as notas filhas da operação estão incluídas."
    : quantity(data.cost) + " por NF-e autorizada.";
  const canBuy = admin && data.checkout_enabled && !pending && !error;

  function open(value: Selection) {
    setFailure("");
    choose(value);
  }

  async function syncPayment() {
    if (lock.current || !data || !admin) return;
    lock.current = true;
    setBusy(true);
    try {
      const result = await billingAction("sync", data);
      setNotice(result.verified ? "Pagamento confirmado. Saldo atualizado." : "Pagamento ainda não confirmado pela Asaas.");
    } catch (cause) {
      setNotice(bffErrorMessage(cause));
    } finally {
      await mutate().catch(() => undefined);
      setBusy(false);
      lock.current = false;
    }
  }

  async function proceed() {
    if (!selection || !admin || !data || lock.current) return;
    lock.current = true;
    setBusy(true);
    setFailure("");
    try {
      const result = await billingAction(selected ? "checkout" : selection === "cancel" ? "cancel" : "abandon", data, selected ?? undefined);
      if (result.url) {
        window.location.assign(result.url);
        return;
      }
      choose(null);
      setNotice(selection === "cancel" ? "Renovação cancelada. Os créditos mantêm a validade original." : "Checkout cancelado.");
    } catch (cause) {
      setFailure(bffErrorMessage(cause));
    } finally {
      await mutate().catch(() => undefined);
      setBusy(false);
      lock.current = false;
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="eyebrow">{organization.nome}</p>
          <h1 className="font-display mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Planos e créditos</h1>
        </div>
        <button className="button button-secondary" type="button" disabled={isValidating} onClick={() => void mutate()}>
          <RefreshCw size={15} className={isValidating ? "animate-spin" : ""} /> Atualizar saldo
        </button>
      </header>
      {notice && <p role="status" className="rounded-2xl bg-sage-soft p-4 text-sm text-sage-strong">{notice}</p>}
      {error && <p role="alert">Os dados podem estar desatualizados. Recarregue o saldo.</p>}
      <section className="surface-card grid overflow-hidden md:grid-cols-2">
        <div className="group flex items-start justify-between gap-3 bg-[#204c31] p-6 text-white sm:p-8">
          <div>
            <p className="text-sm font-medium text-white/85">{sandbox ? "Saldo de teste" : "Saldo disponível da empresa"}</p>
            <p className="font-display my-3 text-4xl font-semibold tabular-nums">{quantity(data.balance)}</p>
            <p className="text-sm text-white/85">{data.monthly} do plano · {data.prepaid} avulsos</p>
            {data.reserved > 0 && <p className="mt-1 text-sm">{data.reserved} em transmissão</p>}
            {data.expires && <p className="mt-2 text-xs text-white/80">Próximo vencimento: {dateLabel(data.expires)}</p>}
          </div>
          <CreditSticker code="wallet" />
        </div>
        <div className="flex flex-col items-start justify-center gap-2 p-6 sm:p-8">
          <p className="eyebrow">Sua assinatura</p>
          <h2 className="font-display text-2xl font-semibold">{plan ? "Plano " + plan.name : "Sem assinatura"}</h2>
          <p className="text-sm leading-6 text-muted-foreground">
            {!plan ? "Compre créditos quando precisar ou receba uma nova franquia todo mês."
              : plan.status === "cancelled" ? "Renovação cancelada. Sua franquia continua válida até o fim do ciclo."
              : plan.status === "overdue" ? "Pagamento pendente. A recarga depende da confirmação da Asaas."
              : quantity(plan.credits) + " por mês" + (renewal ? " · Próxima recarga prevista: " + renewal : "")}
          </p>
          {admin && active && <button type="button" className="text-sm font-semibold underline underline-offset-4" onClick={() => open("cancel")}>Cancelar renovação</button>}
        </div>
      </section>
      <div className="space-y-2 text-sm leading-6 text-muted-foreground">
        {sandbox && <p className="font-semibold text-amber-800 dark:text-amber-300">Ambiente de teste · Sem cobrança real. O saldo de teste não vale em produção.</p>}
        {!data.enforced && <p className="font-semibold text-sage-strong">Emissão liberada para sua equipe, sem descontar créditos.</p>}
        <p>{data.enforced ? "Consumo: " : "Regra prevista: "}{rule} Prévias, rejeições e cartas de correção não consomem créditos.</p>
        {!admin ? <p>Para comprar ou gerenciar a assinatura, procure um administrador da empresa.</p> :
          !data.checkout_enabled && <p>As compras ainda não estão disponíveis.</p>}
      </div>
      {admin && pending && (
        <section className="surface-card flex flex-wrap items-center justify-between gap-4 p-5">
          <div>
            <h2 className="font-semibold">Pedido em andamento · {pendingOffer?.name}</h2>
            <p className="mt-1 text-sm text-muted-foreground">Se já pagou, aguarde a confirmação e atualize o saldo.</p>
          </div>
          {pending.can_sync ? (
            <button type="button" className="button button-secondary" disabled={busy} onClick={() => void syncPayment()}>
              <RefreshCw size={15} className={busy ? "animate-spin" : ""} /> Conferir pagamento
            </button>
          ) : <p className="text-sm">Se o pedido não atualizar, informe ao suporte a referência {pending.id}.</p>}
          {pending.url && <div className="flex flex-wrap gap-2">
            <button type="button" className="button button-secondary" onClick={() => open("abandon")}>Cancelar pedido</button>
            <a className="button button-primary" href={pending.url}>Continuar pagamento <ArrowUpRight size={16} /></a>
          </div>}
        </section>
      )}
      {[true, false].map((monthly) => (
        <section key={String(monthly)}>
          <h2 className="font-display text-2xl font-semibold">{monthly ? "Planos mensais" : "Pacotes avulsos"}</h2>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">{monthly
            ? "Renovação mensal no cartão. Os créditos do plano expiram ao final de cada ciclo."
            : "Pagamento único por Pix ou cartão. Use os créditos em até 12 meses, com ou sem assinatura."}</p>
          <div className={"mt-5 grid gap-4 " + (monthly ? "sm:grid-cols-2" : "md:grid-cols-3")}>
            {catalog.filter((o) => o.monthly === monthly).map((offer) => {
              const current = active && plan.code === offer.code;
              return (
                <article key={offer.code} className={"surface-card group flex flex-col p-5 motion-safe:transition motion-safe:duration-300 motion-safe:hover:-translate-y-1 hover:border-sage hover:shadow-md sm:p-6 " + (current ? "ring-2 ring-sage" : "")}>
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className="text-lg font-semibold">{offer.name}</h3>
                      <p className="mt-1 text-sm font-semibold text-sage-strong">{monthly ? quantity(offer.credits) + " por mês" : "Sem recorrência"}</p>
                    </div>
                    <CreditSticker code={offer.code} />
                  </div>
                  <p className="my-5 flex-1 text-sm leading-6 text-muted-foreground">{suggestions[offer.code]}</p>
                  <p><span className="text-2xl font-semibold tracking-tight">{price(offer.cents)}</span>{monthly && <span className="text-sm text-muted-foreground"> / mês</span>}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{price(offer.cents / offer.credits)} por crédito</p>
                  {admin && <button type="button" disabled={!canBuy || !!(monthly && active)}
                    onClick={() => open(offer)} className={"button mt-5 w-full " + (monthly ? "button-primary" : "button-secondary")}>
                    {current ? <><Check size={16} /> Plano atual</> : monthly && active ? "Já há um plano ativo" : monthly ? "Assinar " + offer.name : "Comprar " + quantity(offer.credits)}
                  </button>}
                </article>
              );
            })}
          </div>
        </section>
      ))}
      <section>
        <h2 className="font-display text-2xl font-semibold">Movimentações recentes</h2>
        <div className="surface-card mt-4 divide-y divide-border px-5 text-sm">
          {!data.history.length && <p className="py-5 text-muted-foreground">Ainda não há movimentações.</p>}
          {data.history.map((entry) => (
            <div key={entry.id} className="flex items-center justify-between gap-3 py-4">
              <div>
                <p className="font-semibold">{entry.label}</p>
                <p className="mt-1 text-xs text-muted-foreground">{dateLabel(entry.date)} · {entry.status}</p>
              </div>
              <p className="shrink-0 font-semibold tabular-nums">{entry.credits > 0 && "+"}{quantity(entry.credits)}</p>
            </div>
          ))}
        </div>
      </section>
      <Sheet open={!!selection} onOpenChange={(value) => { if (!value && !busy) choose(null); }}
        title={selected ? "Resumo do pedido" : selection === "cancel" ? "Cancelar renovação?" : "Cancelar pedido?"}
        description={organization.nome}>
        <div className="space-y-6 pt-6">
          {selected ? (
            <>
              <div className="surface-card space-y-4 p-6">
                <CreditSticker code={selected.code} />
                <h3 className="text-xl font-semibold">{selected.monthly ? "Plano " + selected.name : "Pacote avulso"} · {quantity(selected.credits)}</h3>
                <p className="text-sm text-muted-foreground">{selected.monthly
                  ? "Cobrança recorrente no cartão. A franquia não acumula de um mês para outro. Cancele a renovação nesta página."
                  : "Pagamento único por Pix ou cartão, com validade de 12 meses após a confirmação."}</p>
                <p className="text-2xl font-semibold">{price(selected.cents)}{selected.monthly ? " / mês" : ""}</p>
              </div>
              <p className="flex items-start gap-2 text-sm leading-6"><ShieldCheck className="shrink-0" size={19} />
                {sandbox ? "Este pagamento é uma simulação no ambiente de testes da Asaas." : "Você vai concluir o pagamento na Asaas. Os créditos entram no saldo da empresa após a confirmação."}
              </p>
              {!data.enforced && <p className="text-sm">A Click ainda permite emitir sem consumir créditos. A validade da compra começa no pagamento.</p>}
            </>
          ) : <p className="leading-7">{selection === "cancel"
            ? "O plano deixará de renovar. Os créditos já pagos continuam válidos até o fim do ciclo."
            : "O link de pagamento deixará de funcionar. Se já pagou, atualize o saldo em vez de cancelar."}</p>}
          {failure && <p role="alert" className="flex items-center gap-2 text-sm text-destructive"><CircleAlert size={16} />{failure}</p>}
          <button type="button" disabled={busy || !!error || (selected ? !canBuy : false)} className="button button-primary w-full" onClick={() => void proceed()}>
            {busy ? <><LoaderCircle size={16} className="animate-spin" /> Aguarde...</> : selected ? <>Continuar na Asaas <ArrowUpRight size={16} /></> : selection === "cancel" ? "Confirmar cancelamento da renovação" : "Confirmar cancelamento do pedido"}
          </button>
        </div>
      </Sheet>
    </div>
  );
}
