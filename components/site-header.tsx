"use client";

import Link from "next/link";
import useSWR from "swr";
import { AccountMenu } from "@/components/account-menu";
import type { UserIdentity } from "@/lib/api/auth";
import { routes } from "@/lib/api/routes";
import { bffFetcher } from "@/lib/bff/client";
import { useEffect, useRef, useState } from "react";

import { Brand } from "@/components/brand";
import { ThemeToggle } from "@/components/theme-toggle";

const sections = [
  { id: "como-funciona", label: "Como funciona" },
  { id: "beneficios", label: "Benefícios" },
  { id: "seguranca", label: "Segurança" },
];

export function SiteHeader() {
  const { data } = useSWR<{ user: UserIdentity | null }>(routes.bff.auth.me, bffFetcher);
  const header = useRef<HTMLElement>(null);
  const [active, setActive] = useState("");

  useEffect(() => {
    const targets = sections.map(({ id }) => document.getElementById(id));
    function syncSection() {
      const top = (header.current?.offsetHeight ?? 0) + 12;
      const visible = targets.filter((section) => section && section.getBoundingClientRect().top <= top);
      const bottom = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 1;
      setActive(bottom ? "seguranca" : visible.at(-1)?.id ?? "");
    }

    // Mantenha a opção escolhida durante a rolagem suave até a âncora.
    let timer: number;
    function onScroll() {
      window.clearTimeout(timer);
      timer = window.setTimeout(syncSection, 100);
    }
    syncSection();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", syncSection);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", syncSection);
    };
  }, []);

  return (
    <header ref={header} className="sticky top-0 z-40 border-b border-border/70 bg-background/95 backdrop-blur-xl">
      <div className="page-shell flex flex-wrap items-center justify-between gap-x-2 py-3 max-[360px]:px-3 max-[360px]:[&>a>span:last-child]:text-xl lg:h-20 lg:flex-nowrap lg:py-0">
        <Brand />
        <nav className="order-last mt-2 flex w-full items-center justify-between gap-1 sm:justify-center lg:order-none lg:mt-0 lg:w-auto" aria-label="Principal">
          {sections.map(({ id, label }) => (
            <a key={id} href={`#${id}`}
              aria-current={active === id ? "location" : undefined}
              onClick={() => setActive(id)}
              className={`button min-h-9 px-2 text-xs sm:min-h-10 sm:px-4 sm:text-sm ${
                active === id ? "button-primary dark:bg-[#2b5c34] dark:text-white" : "button-ghost"
              }`}>
              {label}
            </a>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          {data?.user ? <AccountMenu home user={data.user} /> : <>
          <Link href="/login" className="button button-ghost hidden sm:inline-flex">Entrar</Link>
          <Link href="/cadastro" className="button button-primary px-3 text-xs sm:px-4 sm:text-sm">
            <span className="sm:hidden">Cadastre-se</span><span className="hidden sm:inline">Cadastre-se agora</span>
          </Link>
          </>}
        </div>
      </div>
    </header>
  );
}
