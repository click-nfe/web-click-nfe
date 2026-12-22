"use client";

import { Tooltip } from "@base-ui/react/tooltip";
import { Check, ShieldCheck } from "lucide-react";

import { accessTagLabels, type AccessTag } from "@/lib/api/users";

const descriptions: Record<AccessTag, string> = {
  clientes: "Permite cadastrar e editar clientes e consultar os dados do importador.",
  processos: "Permite consultar clientes, criar processos de importação e capturar a DUIMP.",
  emissao: "Permite consultar clientes e processos, usar transportadoras, preparar a NF-e e validar o XML. Assinar e transmitir exige Admin.",
  configuracoes: "Permite consultar a conexão com o Portal Único. Apenas Admin pode testar e substituir credenciais.",
  admin: "Acesso total à empresa, incluindo gestão de usuários, certificados, assinatura e transmissão de NF-e.",
};

type BadgeProps = {
  tag: AccessTag;
  selected?: boolean;
  locked?: boolean;
  toggle?: () => void;
};

function Badge({ tag, selected, locked, toggle }: BadgeProps) {
  const isAdmin = tag === "admin";
  const contents = (
    <>
      {isAdmin ? <ShieldCheck size={15} aria-hidden /> : null}
      {accessTagLabels[tag]}
      {selected && <Check size={14} aria-hidden strokeWidth={2.5} />}
    </>
  );

  return (
    <Tooltip.Root>
      {toggle ? (
        <Tooltip.Trigger
          type="button"
          delay={180}
          aria-pressed={selected}
          aria-description={descriptions[tag]}
          aria-disabled={locked}
          onClick={() => { if (!locked) toggle(); }}
          className={`inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
            locked ? "cursor-default" : "cursor-pointer hover:border-primary"
          } ${
            selected && (!locked || isAdmin) ? "border-primary bg-primary text-primary-foreground"
              : selected ? "border-primary/20 bg-sage-soft text-sage-strong" : "border-border bg-card text-muted-foreground"
          }`}
        >
          {contents}
        </Tooltip.Trigger>
      ) : (
        <Tooltip.Trigger render={<span />} delay={180} className="inline-flex items-center gap-1 rounded-full bg-sage-soft px-2.5 py-1 text-xs font-medium text-sage-strong">
          {contents}
        </Tooltip.Trigger>
      )}
      <Tooltip.Portal>
        <Tooltip.Positioner sideOffset={8} className="z-[70]" collisionPadding={12}>
          <Tooltip.Popup role="tooltip" className="max-w-[min(17rem,85vw)] rounded-xl bg-foreground px-3.5 py-2.5 text-xs leading-5 text-background shadow-lg">
            {descriptions[tag]}
          </Tooltip.Popup>
        </Tooltip.Positioner>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}

export function AssignedTags({ tags }: { tags: AccessTag[] }) {
  const assigned: AccessTag[] = tags.includes("admin") ? ["admin"] : tags;
  return <span className="flex flex-wrap gap-1.5">{assigned.map((tag) => <Badge key={tag} tag={tag} />)}</span>;
}

export function AccessBadges({ tags, onChange, self }: {
  tags: AccessTag[];
  onChange: (tags: AccessTag[]) => void;
  self: boolean;
}) {
  const admin = tags.includes("admin");
  return (
    <fieldset>
      <legend className="text-sm font-medium">Tags de acesso</legend>
      <div className="mt-3 flex flex-wrap gap-2">
        {(Object.keys(accessTagLabels) as AccessTag[]).map((tag) => (
          <Badge key={tag} tag={tag} selected={admin || tags.includes(tag)}
            locked={tag === "admin" ? self : admin}
            toggle={() => onChange(tags.includes(tag) ? tags.filter((value) => value !== tag) : [...tags, tag])} />
        ))}
      </div>
      <p className="mt-3 text-xs leading-5 text-muted-foreground">
        {self ? "Você não pode remover seu próprio acesso administrativo."
          : admin ? "Admin inclui todos os módulos e permite assinar e transmitir NF-e."
          : "Selecione uma ou mais tags. Passe o mouse ou use a tecla Tab para ver cada permissão."}
      </p>
    </fieldset>
  );
}
