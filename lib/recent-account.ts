import type { UserIdentity } from "@/lib/api/auth";
import type { Organization } from "@/lib/api/organization";

export type RecentAccount = {
  email: string;
  organization: string;
  logo?: string;
};

const key = "click-nfe:recent-account";

function safeLogo(value: unknown) {
  if (typeof value !== "string" || value.length > 256_000) return;
  if (/^data:image\/webp;base64,[A-Za-z0-9+/]+={0,2}$/.test(value)) return value;
  if (value.length > 2048) return;
  if (/^https:\/\/|^\/(?![\\/])/i.test(value)) return value;
}

export function rememberAccount(user: UserIdentity, organization: Organization) {
  if (!user.email || !organization.nome || user.organizationId !== organization.id) return;
  const account: RecentAccount = {
    email: user.email,
    organization: organization.nome,
    logo: safeLogo(organization.logo_url),
  };
  try {
    localStorage.setItem(key, JSON.stringify(account));
  } catch {
    // O painel também funciona com armazenamento local bloqueado.
  }
}

export function readRecentAccount() {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function parseRecentAccount(raw: string | null): RecentAccount | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw);
    if (typeof value?.organization !== "string" || !value.organization.trim() || value.organization.length > 255 ||
        typeof value.email !== "string" || value.email.length > 255 || !/^[^\s@]+@[^\s@]+$/.test(value.email)) return null;
    return { email: value.email, organization: value.organization, logo: safeLogo(value.logo) };
  } catch {
    return null;
  }
}

export function forgetRecentAccount() {
  try {
    localStorage.removeItem(key);
  } catch {
    // A conta ainda pode ser ocultada na página atual.
  }
}

export function subscribeRecentAccount(notify: () => void) {
  window.addEventListener("storage", notify);
  return () => window.removeEventListener("storage", notify);
}
