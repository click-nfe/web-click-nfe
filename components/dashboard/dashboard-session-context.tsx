"use client";

import { createContext, useContext, useEffect, type ReactNode } from "react";

import type { UserIdentity } from "@/lib/api/auth";
import type { Organization } from "@/lib/api/organization";
import { rememberAccount } from "@/lib/recent-account";

type DashboardSession = {
  user: UserIdentity;
  organization: Organization;
};

const DashboardSessionContext = createContext<DashboardSession | null>(null);

export function DashboardSessionProvider({
  value,
  children,
}: {
  value: DashboardSession;
  children: ReactNode;
}) {
  useEffect(() => {
    rememberAccount(value.user, value.organization);
  }, [value.user, value.organization]);

  return (
    <DashboardSessionContext.Provider value={value}>
      {children}
    </DashboardSessionContext.Provider>
  );
}

export function useDashboardSession() {
  const session = useContext(DashboardSessionContext);
  if (!session) {
    throw new Error("useDashboardSession deve ser usado dentro do dashboard.");
  }
  return session;
}
