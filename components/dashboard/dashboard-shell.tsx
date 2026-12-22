"use client";

import {
  Building2,
  FileClock,
  LayoutDashboard,
  Menu,
  Settings2,
  Truck,
  UsersRound,
  X,
  type LucideIcon,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";

import { Brand } from "@/components/brand";
import { DashboardSessionProvider } from "@/components/dashboard/dashboard-session-context";
import { AccountMenu } from "@/components/account-menu";
import { CreditBadge } from "@/components/dashboard/credit-badge";
import { ThemeToggle } from "@/components/theme-toggle";
import type { UserIdentity } from "@/lib/api/auth";
import type { Organization } from "@/lib/api/organization";

type NavItem = {
  label: string;
  icon: LucideIcon;
  href?: string;
  tag?: string;
};

const navItems: NavItem[] = [
  { label: "Visão geral", icon: LayoutDashboard, href: "/dashboard" },
  { label: "Processos", icon: FileClock, href: "/dashboard/processos", tag: "processos" },
  { label: "Clientes", icon: UsersRound, href: "/dashboard/clientes", tag: "clientes" },
  { label: "Transportadoras", icon: Truck, href: "/dashboard/transportadoras", tag: "emissao" },
  { label: "Configurações", icon: Settings2, href: "/dashboard/configuracoes", tag: "configuracoes" },
];

function DashboardNav({ user, settings = false, onNavigate }: {
  user: UserIdentity;
  settings?: boolean;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();

  const items = navItems.filter(({ tag }) => {
    if ((tag === "configuracoes") !== settings) return false;
    return !tag || user.access_tags.includes("admin") || user.access_tags.includes(tag) ||
      (tag === "processos" && user.access_tags.includes("emissao"));
  });
  if (!items.length) return null;

  return (
    <nav className={settings ? "mb-4" : "space-y-1"} aria-label={settings ? "Configurações" : "Dashboard"}>
      {items.map(({ label, icon: Icon, href }) => {
        const active = href
          ? href === "/dashboard"
            ? pathname === href
            : pathname.startsWith(href)
          : false;
        const className = `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
          active
            ? "bg-primary text-primary-foreground"
            : "text-muted-foreground hover:bg-muted hover:text-foreground"
        }`;

        if (!href) {
          return (
            <span key={label} className={`${className} cursor-not-allowed opacity-65`}>
              <Icon size={17} />
              <span>{label}</span>
              <span className="ml-auto text-[0.65rem] font-semibold uppercase tracking-wide">Em breve</span>
            </span>
          );
        }

        return (
          <Link
            key={label}
            href={href}
            className={className}
            aria-current={active ? "page" : undefined}
            onClick={onNavigate}
          >
            <Icon size={17} /> {label}
          </Link>
        );
      })}
    </nav>
  );
}

export function DashboardShell({
  user,
  organization,
  children,
}: {
  user: UserIdentity;
  organization: Organization;
  children: ReactNode;
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);


  return (
    <DashboardSessionProvider value={{ user, organization }}>
      <div className="min-h-screen bg-muted/35 lg:grid lg:grid-cols-[17rem_1fr]">
        <aside className="hidden border-r border-border bg-card lg:sticky lg:top-0 lg:flex lg:h-screen lg:self-start lg:flex-col lg:overflow-y-auto lg:p-5">
          <Brand />

        <div className="mt-8 rounded-xl bg-sage-soft p-3">
          <div className="flex items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-lg bg-primary text-primary-foreground">
              {organization.logo_url
                ? <Image src={organization.logo_url} alt="" width={40} height={40} unoptimized className="size-full bg-white object-contain" />
                : <Building2 size={17} />}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{organization.nome}</p>
              <p className="truncate text-xs text-muted-foreground">{organization.slug}</p>
            </div>
          </div>
        </div>

        <div className="mt-7">
          <DashboardNav user={user} />
        </div>

        <div className="mt-auto border-t border-border pt-4">
          <DashboardNav user={user} settings />
          <AccountMenu user={user} />
        </div>
        </aside>

        <main className="min-w-0">
        <header className="sticky top-0 z-30 flex h-20 items-center justify-between border-b border-border bg-background/90 px-5 backdrop-blur-xl sm:px-8 lg:px-10">
          <div className="flex items-center gap-3 lg:hidden">
            <button
              type="button"
              className="icon-button"
              aria-label={mobileMenuOpen ? "Fechar menu" : "Abrir menu"}
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((open) => !open)}
            >
              {mobileMenuOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
            <Brand compact />
          </div>
          <div className="hidden lg:block">
            <p className="text-sm text-muted-foreground">Organização</p>
            <p className="text-sm font-semibold">{organization.nome}</p>
          </div>
          <div className="flex items-center gap-2">
            <CreditBadge credits={organization.credits} />
            <ThemeToggle />
          </div>
        </header>

        {mobileMenuOpen ? (
          <div className="fixed inset-x-0 top-20 z-[35] max-h-[calc(100dvh-5rem)] overflow-y-auto border-b border-border bg-card p-5 shadow-xl lg:hidden">
            <DashboardNav user={user} onNavigate={() => setMobileMenuOpen(false)} />
            <div className="mt-5 border-t border-border pt-4">
              <DashboardNav user={user} settings onNavigate={() => setMobileMenuOpen(false)} />
              <AccountMenu user={user} />
            </div>
          </div>
        ) : null}

        <div className="p-5 sm:p-8 lg:p-10">{children}</div>
        </main>
      </div>
    </DashboardSessionProvider>
  );
}
