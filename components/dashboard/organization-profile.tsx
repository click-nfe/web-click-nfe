"use client";

import { Building2, ImagePlus, LoaderCircle, LockKeyhole, Trash2 } from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { type FormEvent, useRef, useState } from "react";

import { useDashboardSession } from "@/components/dashboard/dashboard-session-context";
import { bffErrorMessage } from "@/lib/bff/client";
import { updateOrganization } from "@/lib/bff/organization";
import { formatCnpj } from "@/lib/client-display";

function LockedField({ label, value }: { label: string; value?: string | null }) {
  return (
    <label className="block text-sm font-medium">
      {label}
      <span className="relative mt-2 block">
        <input readOnly value={value || "Não informado"} className="field-input w-full bg-muted/60 pr-11 text-muted-foreground shadow-none" />
        <LockKeyhole aria-hidden size={16} className="absolute top-4 right-4 text-muted-foreground" />
      </span>
    </label>
  );
}

export function OrganizationProfile() {
  const { user, organization } = useDashboardSession();
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(organization.nome);
  const [phone, setPhone] = useState(organization.telefone ?? "");
  const [image, setImage] = useState<string | null | undefined>(undefined);
  const [reading, setReading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ error?: boolean; text: string }>();
  const logo = image === undefined ? organization.logo_url : image;

  if (!user.access_tags.includes("admin")) {
    return <p className="surface-card p-6">Apenas administradores podem editar os dados da empresa.</p>;
  }

  function chooseImage(file?: File) {
    if (!file) return;
    setNotice(undefined);
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 1024 * 1024) {
      setNotice({ error: true, text: "Selecione um arquivo JPG, PNG ou WebP de até 1 MB." });
      return;
    }
    setReading(true);
    const reader = new FileReader();
    reader.onloadend = () => {
      setReading(false);
      if (typeof reader.result === "string") setImage(reader.result);
      else setNotice({ error: true, text: "Não foi possível abrir essa imagem." });
    };
    reader.readAsDataURL(file);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (reading || saving) return;
    setSaving(true);
    setNotice(undefined);
    try {
      const result = await updateOrganization({ nome: name.trim(), telefone: phone.trim() || null, logo_url: image });
      setName(result.nome);
      setPhone(result.telefone ?? "");
      setImage(undefined);
      setNotice({ text: "Dados da empresa atualizados." });
      router.refresh();
    } catch (error) {
      setNotice({ error: true, text: bffErrorMessage(error) });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-5xl">
      <h1 className="font-display text-4xl font-semibold tracking-[-0.04em]">Sua empresa</h1>
      <p className="mt-2 text-muted-foreground">Mantenha as informações de identificação e contato atualizadas.</p>
      <form onSubmit={submit} className="surface-card mt-8 p-5 sm:p-8">
        <fieldset disabled={reading || saving} className="min-w-0">
          <div className="flex flex-wrap items-center gap-5 border-b border-border pb-6">
            <span className="grid size-20 shrink-0 place-items-center overflow-hidden rounded-2xl border border-border bg-sage-soft text-sage-strong">
              {logo ? <Image alt="Imagem da empresa" src={logo} width={80} height={80} unoptimized className="size-full bg-white object-contain" />
                : <Building2 size={32} aria-hidden />}
            </span>
            <div>
              <input type="file" ref={input} accept="image/png,image/jpeg,image/webp" hidden
                onChange={(event) => { chooseImage(event.target.files?.[0]); event.target.value = ""; }} />
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" className="button button-secondary" onClick={() => input.current?.click()}>
                  <ImagePlus size={16} /> {logo ? "Alterar imagem" : "Adicionar imagem"}
                </button>
                {logo && <button type="button" className="button button-ghost text-destructive"
                  onClick={() => { setImage(null); setNotice(undefined); }}><Trash2 size={15} /> Remover</button>}
              </div>
              <p className="mt-2 text-xs text-muted-foreground">JPG, PNG ou WebP de até 1 MB.</p>
            </div>
          </div>
          <div className="mt-6 grid gap-5 md:grid-cols-2">
            <label className="block text-sm font-medium">Nome da organização
              <input className="field-input mt-2 w-full" autoComplete="organization" required maxLength={255} value={name}
                onChange={(e) => setName(e.target.value)} />
            </label>
            <LockedField label="CNPJ" value={organization.cnpj ? formatCnpj(organization.cnpj) : null} />
            <LockedField label="E-mail de contato" value={organization.email} />
            <label className="block text-sm font-medium">Telefone
              <input className="field-input mt-2 w-full" type="tel" autoComplete="tel" maxLength={64}
                placeholder="(00) 00000-0000" value={phone} onChange={(e) => setPhone(e.target.value)} />
            </label>
          </div>
          <div className="mt-7 flex flex-wrap items-center justify-end gap-4">
            {notice && <p role={notice.error ? "alert" : "status"}
              className={`mr-auto text-sm ${notice.error ? "text-destructive" : "text-sage-strong"}`}>{notice.text}</p>}
            <button className="button button-primary w-full sm:w-auto" disabled={!name.trim()}>
              {saving && <LoaderCircle size={16} className="animate-spin" />} {saving ? "Salvando..." : "Salvar alterações"}
            </button>
          </div>
        </fieldset>
      </form>
    </div>
  );
}
