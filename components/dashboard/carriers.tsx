"use client";

import { ChevronLeft, ChevronRight, LoaderCircle, Pencil, Plus, Save, Search, Truck, X } from "lucide-react";
import { useDeferredValue, useState, type FormEvent } from "react";
import useSWR, { useSWRConfig } from "swr";

import { useDashboardSession } from "@/components/dashboard/dashboard-session-context";
import { MunicipalitySearch } from "@/components/dashboard/fiscal-reference-search";
import { Sheet } from "@/components/ui/sheet";
import { routes } from "@/lib/api/routes";
import { bffClient, bffErrorMessage, bffFetcher } from "@/lib/bff/client";
import { formatTaxId, type Carrier, type TransportFields } from "@/lib/carriers";

const api = routes.bff.carriers;

function CarrierForm({ initial, onClose, onSaved }: {
  initial: Partial<Carrier>; onClose: () => void; onSaved: (row: Carrier) => void;
}) {
  const [city, setCity] = useState({ name: initial.municipality_name ?? "", code: initial.municipality_code ?? "", state: initial.state ?? "" });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const { mutate } = useSWRConfig();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    event.stopPropagation();
    if (!city.code) return setError("Selecione o município no catálogo para confirmar a UF.");
    const body = Object.fromEntries(new FormData(event.currentTarget));
    const taxId = String(body.tax_id).replace(/[.\s/-]/g, "");
    if (!/^(\d{11}|\d{14})$/.test(taxId)) return setError("Informe um CPF de 11 ou CNPJ de 14 dígitos.");
    const payload = { ...body, tax_id: taxId, municipality_code: city.code, active: initial.id ? body.active === "on" : true };
    setSaving(true);
    setError("");
    try {
      const result = initial.id
        ? await bffClient.patch<Carrier>(api.detail(initial.id), payload)
        : await bffClient.post<Carrier>(api.list, payload);
      void mutate(key => typeof key === "string" && key.startsWith(api.list + "?"));
      onSaved(result.data);
    } catch (cause) {
      setError(bffErrorMessage(cause));
    } finally {
      setSaving(false);
    }
  }

  function field(key: keyof Carrier, label: string, limit: number, required = false, type = "text") {
    return <label>
      <span className="field-label">{label}{required && " *"}</span>
      <input className="field-input" name={key} type={type} required={required} maxLength={limit}
        defaultValue={String(initial[key] ?? "")} />
    </label>;
  }

  return (
    <Sheet open onOpenChange={open => { if (!open && !saving) onClose(); }}
      title={initial.id ? "Editar transportadora" : "Cadastrar transportadora"}
      description="Cadastro compartilhado entre os processos da empresa. Notas já salvas mantêm os dados originais.">
      <form onSubmit={submit} className="pt-6">
        <fieldset disabled={saving} className="grid min-w-0 gap-4 sm:grid-cols-2">
          {field("legal_name", "Razão social ou nome", 60, true)}
          {field("tax_id", "CNPJ ou CPF", 18, true)}
          {field("trade_name", "Nome fantasia", 60)}
          {field("state_registration", "Inscrição estadual", 30)}
          {field("street", "Logradouro", 255, true)}
          {field("number", "Número", 60, true)}
          {field("district", "Bairro", 120, true)}
          {field("complement", "Complemento", 255)}
          <MunicipalitySearch value={city.name} selectedCode={city.code}
            onQueryChange={name => setCity({ name, code: "", state: "" })} onSelect={setCity} />
          <div className="grid grid-cols-[1fr_5rem] gap-3">
            {field("zip_code", "CEP", 9, true)}
            <label><span className="field-label">UF</span><input readOnly className="field-input" value={city.state} /></label>
          </div>
          {field("phone", "Telefone", 20, false, "tel")}
          {field("email", "E-mail", 255, false, "email")}
          {initial.id && <label className="flex items-center gap-2 text-sm font-medium sm:col-span-2">
            <input name="active" type="checkbox" defaultChecked={initial.active} className="size-4 accent-primary" />
            Ativa para novas notas
          </label>}
        </fieldset>
        <div className="sticky bottom-0 mt-5 border-t border-border bg-background py-4">
          {error && <p role="alert" className="mb-3 text-sm text-destructive">{error}</p>}
          <button type="submit" className="button button-primary w-full" disabled={saving}>
            {saving ? <LoaderCircle size={16} className="animate-spin" /> : <Save size={16} />} Salvar transportadora
          </button>
        </div>
      </form>
    </Sheet>
  );
}

function CarrierList({ select, edit }: { select?: (row: Carrier) => void; edit?: (row: Carrier) => void }) {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(select ? "true" : "");
  const [offset, setOffset] = useState(0);
  const term = useDeferredValue(query.trim());
  const params = new URLSearchParams({ q: term, offset: String(offset), limit: "10" });
  if (active) params.set("active", active);
  const { data, error, isLoading } = useSWR<{ items: Carrier[]; total: number }>(api.list + "?" + params, bffFetcher);

  return <div className="space-y-4">
    <div className="flex flex-wrap gap-3">
      <label className="relative min-w-0 flex-1 basis-56">
        <Search size={17} className="absolute top-4 left-4 text-muted-foreground" />
        <input type="search" className="field-input pl-11" placeholder="Nome, CNPJ ou CPF" maxLength={120}
          aria-label="Buscar transportadora" value={query} onChange={event => { setOffset(0); setQuery(event.target.value); }} />
      </label>
      {!select && <select className="field-input w-auto" aria-label="Situação" value={active}
        onChange={event => { setOffset(0); setActive(event.target.value); }}>
        <option value="">Todas</option><option value="true">Ativas</option><option value="false">Inativas</option>
      </select>}
    </div>
    {isLoading && <p role="status" className="py-5 text-sm">Buscando transportadoras…</p>}
    {error && <p role="alert" className="text-sm text-destructive">{bffErrorMessage(error)}</p>}
    {data && <div className="divide-y divide-border">
      {!data.items.length && <p className="py-6 text-center text-sm text-muted-foreground">
        {term || active ? "Nenhuma transportadora encontrada." : "Cadastre uma transportadora para reutilizá-la nas próximas notas."}
      </p>}
      {data.items.map(row => <div key={row.id} className="flex flex-wrap items-center gap-3 py-4">
        <span className="grid size-10 place-items-center rounded-xl bg-sage-soft text-sage-strong"><Truck size={18} /></span>
        <div className="min-w-0 flex-1 basis-40 wrap-anywhere">
          <p className="font-semibold">{row.legal_name}{!row.active && <span className="ml-2 rounded-full bg-muted px-2 py-1 text-xs">Inativa</span>}</p>
          <p className="text-sm text-muted-foreground">{formatTaxId(row.tax_id)} · {row.municipality_name}/{row.state}</p>
        </div>
        {select ? <button type="button" className="button button-secondary" onClick={() => select(row)}>Usar na nota</button>
          : edit && <button type="button" className="button button-secondary" onClick={() => edit(row)}><Pencil size={14} />Editar</button>}
      </div>)}
    </div>}
    {data && (data.total > 10 || offset > 0) && <div className="flex items-center justify-end gap-3 text-sm">
      {offset + 1}–{offset + data.items.length} de {data.total}
      <button type="button" aria-label="Página anterior" className="icon-button" disabled={!offset} onClick={() => setOffset(offset - 10)}><ChevronLeft size={16} /></button>
      <button type="button" aria-label="Próxima página" className="icon-button" disabled={offset + 10 >= data.total} onClick={() => setOffset(offset + 10)}><ChevronRight size={16} /></button>
    </div>}
  </div>;
}

export function CarrierDirectory() {
  const { user } = useDashboardSession();
  const admin = user.access_tags.includes("admin");
  const [editing, setEditing] = useState<Partial<Carrier> | null>(null);
  const [notice, setNotice] = useState("");
  if (!admin && !user.access_tags.includes("emissao")) return <p>Solicite a tag Emissão para consultar transportadoras.</p>;

  return <section>
    <div className="flex flex-wrap items-end justify-between gap-5">
      <div>
        <h1 className="font-display text-4xl font-semibold">Transportadoras</h1>
        <p className="mt-2 text-muted-foreground">Reutilize os dados de transporte ao preparar suas notas.</p>
      </div>
      {admin && <button type="button" className="button button-primary" onClick={() => setEditing({})}>
        <Plus size={17} /> Nova transportadora
      </button>}
    </div>
    <div className="surface-card mt-8 p-5 sm:p-7">
      {notice && <p role="status" className="mb-4 text-sm text-sage-strong">{notice}</p>}
      <CarrierList edit={admin ? setEditing : undefined} />
    </div>
    {editing && <CarrierForm initial={editing} onClose={() => setEditing(null)}
      onSaved={row => { setEditing(null); setNotice(`Transportadora ${row.legal_name} salva.${row.active ? "" : " Cadastro inativo."}`); }} />}
  </section>;
}

export function CarrierPicker({ values, onSelect }: {
  values: TransportFields; onSelect: (row: Carrier | null) => void;
}) {
  const { user } = useDashboardSession();
  const [mode, setMode] = useState<"list" | "create" | null>(null);
  const [saved, setSaved] = useState("");
  const filled = Boolean(values.carrierName || values.carrierTaxId || values.carrierAddress || values.carrierCity || values.carrierState || values.carrierStateRegistration);
  return (
    <div className="mb-5">
      <div className="flex flex-wrap gap-2">
        <button type="button" className="button button-secondary" onClick={() => setMode("list")}><Truck size={16} /> Escolher transportadora</button>
        {user.access_tags.includes("admin") && <button type="button" className="button button-secondary" onClick={() => setMode("create")}>
          <Save size={16} /> {filled ? "Salvar no cadastro" : "Nova transportadora"}
        </button>}
        {filled && <button type="button" className="button button-ghost" onClick={() => { onSelect(null); setSaved(""); }}>
          <X size={15} /> Limpar transportadora
        </button>}
      </div>
      {saved && <p role="status" className="mt-3 text-sm text-sage-strong">{saved}</p>}
      {mode === "list" && <Sheet open onOpenChange={() => setMode(null)} title="Escolher transportadora"
        description="Ao selecionar, os dados da transportadora serão substituídos nesta nota. Frete e volumes serão mantidos.">
        <div className="pt-5"><CarrierList select={row => { onSelect(row); setMode(null); setSaved(""); }} /></div>
      </Sheet>}
      {mode === "create" && <CarrierForm initial={{
        legal_name: values.carrierName, tax_id: values.carrierTaxId, street: values.carrierAddress,
        state_registration: values.carrierStateRegistration, municipality_name: values.carrierCity, state: values.carrierState,
      }} onClose={() => setMode(null)} onSaved={row => {
        onSelect(row);
        setMode(null);
        setSaved("Transportadora cadastrada. Confira os dados e salve as alterações da nota.");
      }} />}
    </div>
  );
}
