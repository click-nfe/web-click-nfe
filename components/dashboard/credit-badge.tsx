"use client";

import Link from "next/link";
import { ArrowUpRight, CircleDollarSign } from "lucide-react";
import { useDashboardSession } from "@/components/dashboard/dashboard-session-context";
import { billingPath, dateLabel, useBilling } from "@/lib/billing";

export function CreditBadge() {
  const { organization } = useDashboardSession();
  const { data } = useBilling(organization.id);
  const plan = data?.plan;
  const balance = data?.balance;
  return (
    <Link href={billingPath} aria-label={(balance ?? "Saldo de") + " créditos · Ver planos e créditos"}
      className="group relative inline-flex h-10 items-center gap-1.5 rounded-full border border-border bg-card px-3 text-sm font-semibold tabular-nums text-sage-strong transition hover:bg-sage-soft focus-visible:ring-2 focus-visible:ring-ring">
      <CircleDollarSign size={18} aria-hidden />
      {balance == null ? "—" : balance.toLocaleString("pt-BR")} {balance === 1 ? "crédito" : "créditos"}
      <span aria-hidden className="pointer-events-none invisible absolute top-full right-0 z-50 mt-2 w-60 translate-y-1 rounded-2xl border border-border bg-card p-4 text-left text-foreground opacity-0 shadow-lg transition group-hover:visible group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:visible group-focus-visible:translate-y-0 group-focus-visible:opacity-100">
        {plan ? "Plano " + plan.name : "Créditos da empresa"}
        <span className="my-1 block text-xs font-normal text-muted-foreground">
          {plan?.renews && plan.status === "active" ? "Próxima recarga: " + dateLabel(plan.renews)
            : data?.environment === "sandbox" ? "Saldo de teste" : data?.enforced ? "Saldo compartilhado pela equipe" : "Emissão liberada sem consumo."}
        </span>
        <span className="mt-2 flex items-center gap-1 text-sage-strong">{plan ? "Gerenciar plano" : "Ver planos e pacotes"} <ArrowUpRight size={15} /></span>
      </span>
    </Link>
  );
}
