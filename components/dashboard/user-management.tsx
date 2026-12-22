"use client";

import { FormEvent, useState } from "react";
import useSWR from "swr";
import { LoaderCircle, Plus, UsersRound } from "lucide-react";
import { useDashboardSession } from "@/components/dashboard/dashboard-session-context";
import { Sheet } from "@/components/ui/sheet";
import { routes } from "@/lib/api/routes";
import { AccessBadges, AssignedTags } from "@/components/dashboard/access-badges";
import type { ManagedUser, UserPayload } from "@/lib/api/users";
import { bffErrorMessage, bffFetcher } from "@/lib/bff/client";
import { saveUser } from "@/lib/bff/users";

const defaultForm: UserPayload = { nome: "", email: "", setor: "", ativo: true, access_tags: [], password: "" };
export function UserManagement() {
  const { user } = useDashboardSession();
  const admin = user.access_tags.includes("admin");
  const { data, error, mutate, isLoading } = useSWR<ManagedUser[]>(admin ? routes.bff.users.list : null, bffFetcher);
  const [editing, setEditing] = useState<ManagedUser | null>(null);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<UserPayload>(defaultForm);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  function start(item?: ManagedUser) {
    setEditing(item ?? null); setForm(item ? { nome: item.nome, email: item.email, setor: item.setor, ativo: item.ativo, access_tags: item.access_tags, password: "" } : { ...defaultForm });
    setNotice(""); setOpen(true);
  }
  async function submit(event: FormEvent) {
    event.preventDefault(); setSaving(true); setNotice("");
    try { await saveUser(form, editing?.id); await mutate(); setOpen(false); setNotice(editing ? "Usuário atualizado." : "Usuário cadastrado."); }
    catch (err) { setNotice(bffErrorMessage(err)); }
    finally { setSaving(false); }
  }
  return <>
    <div className="flex flex-wrap items-end justify-between gap-5"><div><h1 className="font-display text-4xl font-semibold">Usuários</h1><p className="mt-2 text-muted-foreground">Cadastre pessoas e escolha os módulos acessíveis por tags.</p></div>
      {admin && <button type="button" className="button button-primary" onClick={() => start()}><Plus size={17} /> Novo usuário</button>}</div>
    {!admin ? <p className="surface-card mt-8 p-6">Apenas administradores podem gerenciar usuários.</p> : <section className="surface-card mt-8 divide-y divide-border overflow-hidden" aria-busy={isLoading}>
      {error && <p role="alert" className="p-6 text-destructive">{bffErrorMessage(error)}</p>}
      {notice && !open && <p role="status" className="p-6 text-sage-strong">{notice}</p>}
      {isLoading && <p className="p-6">Carregando usuários...</p>}
      {data?.map((item) => <button type="button" key={item.id} onClick={() => start(item)} className="flex w-full flex-wrap items-center justify-between gap-3 px-6 py-5 text-left transition hover:bg-muted/60 focus-visible:outline-2 focus-visible:outline-primary">
        <div className="min-w-0 wrap-anywhere"><p className="font-semibold">{item.nome} {item.id === user.id && <span className="text-xs text-muted-foreground">(você)</span>}</p><p className="mt-1 text-sm text-muted-foreground">{item.email} · {item.ativo ? "Ativo" : "Inativo"}</p></div>
        <AssignedTags tags={item.access_tags} />
      </button>)}
      {!isLoading && !error && !data?.length && <div className="p-8 text-center"><UsersRound size={24} className="mx-auto text-sage-strong" /><p className="mt-3">Nenhum usuário cadastrado.</p></div>}
    </section>}
    <Sheet open={open} onOpenChange={(next) => { if (!saving) { setOpen(next); setNotice(""); } }} title={editing ? "Editar usuário" : "Novo usuário"} description="Defina as informações e tags que liberam cada módulo.">
      <form onSubmit={submit} className="space-y-5 pt-6">
        {open && notice && <p role="alert" className="text-sm text-destructive">{notice}</p>}
        <label className="block text-sm font-medium">Nome<input required maxLength={255} className="field-input mt-1 w-full" value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} /></label>
        <label className="block text-sm font-medium">E-mail<input required type="email" maxLength={255} className="field-input mt-1 w-full" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>
        <label className="block text-sm font-medium">Setor<input maxLength={255} className="field-input mt-1 w-full" value={form.setor ?? ""} onChange={(e) => setForm({ ...form, setor: e.target.value })} /></label>
        <AccessBadges tags={form.access_tags} self={editing?.id === user.id}
          onChange={(access_tags) => setForm({ ...form, access_tags })} />
        <label className="block text-sm font-medium">{editing ? "Nova senha (opcional)" : "Senha inicial"}<input type="password" minLength={8} required={!editing} autoComplete="new-password" className="field-input mt-1 w-full" value={form.password ?? ""} onChange={(e) => setForm({ ...form, password: e.target.value })} /></label>
        {editing && <label className="flex items-center gap-3 text-sm"><input type="checkbox" disabled={editing.id === user.id} checked={form.ativo} onChange={(e) => setForm({ ...form, ativo: e.target.checked })} />Usuário ativo</label>}
        <button className="button button-primary w-full justify-center" disabled={saving || !form.access_tags.length}>{saving && <LoaderCircle size={16} className="animate-spin" />}{saving ? "Salvando..." : "Salvar usuário"}</button>
      </form>
    </Sheet>
  </>;
}
