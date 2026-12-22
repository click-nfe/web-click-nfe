"use client";

import { Popover } from "@base-ui/react/popover";
import { ArrowUpRight, CircleDollarSign } from "lucide-react";
import type { Organization } from "@/lib/api/organization";

export function CreditBadge({ credits }: { credits?: Organization["credits"] }) {
  const balance = credits?.balance;
  const plan = credits?.plan;
  const date = plan?.nextRecharge?.slice(0, 10).split("-").reverse().join("/");
  return (
    <Popover.Root>
      <Popover.Trigger openOnHover delay={150} closeDelay={200}
        className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full border border-border bg-card px-3.5 text-sm font-semibold tabular-nums text-sage-strong transition hover:bg-sage-soft data-popup-open:bg-sage-soft">
        <CircleDollarSign size={18} aria-hidden />
        {balance == null ? "—" : balance.toLocaleString("pt-BR")} {balance === 1 ? "crédito" : "créditos"}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner align="end" sideOffset={8} collisionPadding={12} className="z-50">
          <Popover.Popup className="w-64 rounded-2xl border border-border bg-card p-4 shadow-lg">
            <Popover.Title className="text-sm font-semibold">{plan ? `Plano ${plan.name}` : "Créditos da empresa"}</Popover.Title>
            <Popover.Description className="mt-1 text-sm text-muted-foreground">
              {plan ? (date ? `Próxima recarga: ${date}` : "Próxima recarga a definir.")
                : balance == null ? "Uso liberado. O saldo de créditos ainda não está ativo." : "Sem plano ativo."}
            </Popover.Description>
            {!plan && <div className="mt-3 flex items-center gap-1 rounded-xl bg-sage-soft px-3 py-2 text-sm font-semibold text-sage-strong">
              Faça um upgrade <ArrowUpRight size={14} /><span className="ml-auto text-xs font-normal">Em breve</span>
            </div>}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
