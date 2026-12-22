"use client";

import { Popover } from "@base-ui/react/popover";
import { ChevronsUpDown, FileClock, LayoutDashboard, UsersRound } from "lucide-react";
import Link from "next/link";

import { LogoutButton } from "@/components/logout-button";
import type { UserIdentity } from "@/lib/api/auth";

export function AccountMenu({ user, home = false }: { user: UserIdentity; home?: boolean }) {
  const tags = user.access_tags;
  const admin = tags.includes("admin");
  const links = [
    { href: "/dashboard", title: "Visão geral", icon: LayoutDashboard, show: true },
    { href: "/dashboard/processos", title: "Processos", icon: FileClock, show: admin || tags.includes("processos") || tags.includes("emissao") },
    { href: "/dashboard/clientes", title: "Clientes", icon: UsersRound, show: admin || tags.includes("clientes") },
  ];
  const identity = <span className="min-w-0 flex-1 text-left">
    <span className="block truncate text-sm font-semibold">{user.nome}</span>
    <span className="block truncate text-xs text-muted-foreground">{user.email}</span>
  </span>;

  return (
    <Popover.Root>
      <Popover.Trigger aria-label={`Menu da conta de ${user.nome}`}
        className={`flex cursor-pointer items-center gap-3 outline-offset-4 transition hover:bg-muted data-popup-open:bg-muted ${home ? "rounded-full" : "w-full rounded-xl p-2"}`}>
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">
          {user.nome.trim()[0]?.toUpperCase()}
        </span>
        {!home && <>{identity}<ChevronsUpDown size={16} className="text-muted-foreground" /></>}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner side={home ? "bottom" : "top"} align={home ? "end" : "start"} sideOffset={8} className="z-50" collisionPadding={12}>
          <Popover.Popup aria-label="Minha conta" className="w-60 rounded-2xl border border-border bg-card p-2 text-foreground shadow-lg">
            {home && <>
              <div className="mb-1 border-b border-border px-3 py-2.5">{identity}</div>
              {links.filter(link => link.show).map(({ href, title, icon: Icon }) =>
                <Link key={href} href={href} className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-muted">
                  <Icon size={16} />{title}
                </Link>)}
              <hr className="my-1 border-border" />
            </>}
            <LogoutButton />
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
