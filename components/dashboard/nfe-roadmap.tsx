"use client";

import { NfeShortcuts, type ShortcutProps } from "@/components/dashboard/nfe-shortcuts";
import { ChevronDown, Check, PanelRight, X } from "lucide-react";
import { useEffect, useState } from "react";

const stages = [
  { id: "nfe-cliente", title: "Cliente" },
  { id: "nfe-duimp", title: "Capturar DUIMP" },
  { id: "nfe-contexto", title: "Contexto fiscal" },
  { id: "nfe-finalidades", title: "Finalidades" },
  { id: "plano-de-notas", title: "Plano de notas" },
  { id: "rascunhos-nfe", title: "Rascunhos" },
  { id: "xmls-nfe", title: "XML e XSD" },
  { id: "assinatura-nfe", title: "Assinatura e PDF" },
  { id: "transmissao-nfe", title: "SEFAZ" },
] as const;

export function NfeRoadmap({ client, cnpj, duimp, ...shortcuts }: ShortcutProps & {
  client?: string | null; cnpj?: string; duimp?: string | null;
}) {
  const [details, setDetails] = useState(false);
  const [available, setAvailable] = useState<string[]>(["nfe-cliente"]);
  const [current, setCurrent] = useState("nfe-cliente");
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    const root = document.getElementById("nfe-process-content");
    if (!root) return;
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const enabled = stages.filter(({ id }) => {
          const element = document.getElementById(id);
          return element && element.dataset.unlocked !== "false";
        });
        const ids = enabled.map(({ id }) => id);
        setAvailable((previous) => previous.join("|") === ids.join("|") ? previous : ids);
        const threshold = window.innerWidth < 1024 ? 220 : 160;
        const visible = enabled.filter(({ id }) =>
          (document.getElementById(id)?.getBoundingClientRect().top ?? Infinity) <= threshold
        );
        setCurrent(visible.at(-1)?.id ?? enabled[0]?.id ?? "nfe-cliente");
      });
    };
    update();
    const observer = new MutationObserver(update);
    observer.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-unlocked"] });
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  function goTo(id: string) {
    if (!available.includes(id)) return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.getElementById(id)?.scrollIntoView({ behavior: reducedMotion ? "instant" : "smooth", block: "start" });
    setCurrent(id);
    setDetails(false);
    setExpanded(false);
  }

  const latest = stages.find(({ id }) => id === available.at(-1)) ?? stages[0];
  const list = (
    <ol className="space-y-0.5">
      {stages.map(({ id, title }, index) => {
        const enabled = available.includes(id);
        const active = current === id;
        const completed = enabled && available.indexOf(id) < available.indexOf(current);
        return (
          <li key={id} className={`relative pl-7 pb-2 last:pb-0 ${enabled ? "" : "opacity-40"}`}>
            {index < stages.length - 1 ? (
              <span aria-hidden="true" className={`absolute left-[0.64rem] top-6 h-[calc(100%-0.4rem)] border-l-2 ${enabled && available.includes(stages[index + 1].id) ? "border-primary/50" : "border-dashed border-border"}`} />
            ) : null}
            <span aria-hidden="true" className={`absolute left-0 top-1 grid size-6 place-items-center rounded-full border text-xs font-semibold ${active ? "border-primary bg-primary text-primary-foreground" : enabled ? "border-primary/40 bg-sage-soft text-sage-strong" : "border-border bg-muted text-muted-foreground"}`}>
              {completed ? <Check size={13} /> : index + 1}
            </span>
            {enabled ? (
              <button type="button" onClick={() => goTo(id)} aria-current={active ? "step" : undefined} className={`w-full rounded-md px-1 py-1 text-left text-sm hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${active ? "font-semibold text-foreground" : "text-muted-foreground"}`}>
                {title}
              </button>
            ) : <span className="block px-1 py-1 text-sm text-muted-foreground">{title}</span>}
          </li>
        );
      })}
    </ol>
  );

  const jump = (
    <button type="button" onClick={() => goTo(latest.id)} aria-label={`Ir à última etapa liberada: ${latest.title}`}
      className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-xl text-left text-sm font-semibold outline-offset-4 hover:text-sage-strong">
      <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary text-xs text-primary-foreground">{stages.indexOf(latest) + 1}</span>
      <span className="truncate">{latest.title}</span>
    </button>
  );
  const toggle = (
    <button type="button" aria-label={expanded ? "Recolher etapas" : "Expandir etapas"} aria-expanded={expanded}
      aria-controls="nfe-steps" onClick={() => { setExpanded(!expanded); setDetails(false); }}
      className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-full text-muted-foreground hover:bg-muted">
      <ChevronDown size={17} className={`motion-safe:transition-transform ${expanded ? "rotate-180" : ""}`} />
    </button>
  );
  const transition = "grid motion-safe:transition-[grid-template-rows,opacity] motion-safe:duration-300 ease-in-out";
  const hidden = "grid-rows-[0fr] opacity-0";
  const visible = "grid-rows-[1fr] opacity-100";
  return (
    <aside aria-label="Resumo da emissão"
      className="fixed inset-x-0 top-20 z-[25] max-h-[calc(100dvh-6rem)] overflow-y-auto overscroll-contain border-b border-border bg-card px-5 shadow-lg lg:inset-x-auto lg:top-28 lg:right-5 lg:max-h-[calc(100dvh-8rem)] lg:w-60 lg:rounded-2xl lg:border lg:px-4">
      <nav className="flex items-center gap-2 py-3 lg:hidden" aria-label="Acesso rápido">
        {jump}{toggle}
        <button type="button" className="grid size-8 place-items-center rounded-full bg-muted" aria-label="Dados e arquivos da nota"
          aria-expanded={details} onClick={() => { setDetails(!details); setExpanded(false); }}>
          {details ? <X size={16} /> : <PanelRight size={16} />}
        </button>
      </nav>
      <div className={`${transition} ${expanded ? hidden : visible} ${details ? "" : "max-lg:hidden"}`} inert={expanded}>
        <div className="min-h-0 overflow-hidden">
          <div className="space-y-3 pb-4 lg:pt-4">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Cliente</p>
              <p className="mt-1 text-sm font-semibold wrap-anywhere">{client || "Carregando…"}</p>
              <p className="text-xs text-muted-foreground">{cnpj}</p>
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground">DUIMP</p>
              <p className="mt-1 text-sm font-semibold tabular-nums">{duimp || "Aguardando captura"}</p>
            </div>
          </div>
        </div>
      </div>
      <nav aria-label="Etapas da NF-e">
        <div className="hidden items-center gap-1 border-border py-3 lg:flex lg:border-t">
          {expanded ? <span className="flex-1 text-sm font-semibold">Etapas da NF-e</span> : jump}
          {toggle}
        </div>
        <div id="nfe-steps" className={`${transition} ${expanded ? visible : hidden}`} inert={!expanded}>
          <div className="min-h-0 overflow-hidden"><div className="px-1 pb-4">{list}</div></div>
        </div>
      </nav>
      <div className={`${transition} ${expanded ? hidden : visible} ${details ? "" : "max-lg:hidden"}`} inert={expanded}>
        <div className="min-h-0 overflow-hidden">
          <div className="pb-4"><NfeShortcuts {...shortcuts} /></div>
        </div>
      </div>
    </aside>
  );
}
