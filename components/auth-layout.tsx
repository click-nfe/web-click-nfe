import type { ReactNode } from "react";

import { Brand } from "@/components/brand";
import { ThemeToggle } from "@/components/theme-toggle";

export function AuthLayout({ children, aside }: { children: ReactNode; aside: ReactNode }) {
  return (
    <main className="grid min-h-dvh lg:grid-cols-[0.9fr_1.1fr]">
      <section className="flex min-w-0 flex-col px-5 py-5 sm:px-10 lg:px-[4vw] lg:py-7">
        <header className="flex items-center justify-between">
          <Brand />
          <ThemeToggle />
        </header>
        <div className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center pt-10 pb-14 sm:pb-20">
          {children}
        </div>
      </section>
      <aside className="relative hidden overflow-hidden bg-foreground p-[4vw] text-background lg:flex lg:flex-col lg:justify-between dark:bg-card dark:text-card-foreground">
        <div className="pointer-events-none absolute -right-20 -top-20 size-96 rounded-full bg-sage/25 blur-3xl" />
        <p className="relative text-xs font-semibold uppercase tracking-[0.18em] text-sage">Click NFe</p>
        {aside}
      </aside>
    </main>
  );
}
