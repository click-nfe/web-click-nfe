import { bffClient, bffFetcher } from "@/lib/bff/client";
import useSWR from "swr";

export const billingPath = "/dashboard/creditos";
export const billingUrl = "/api/billing";

export type Offer = {
  code: string;
  name: string;
  credits: number;
  cents: number;
  monthly: boolean;
};

export type Billing = {
  organization_id: string;
  balance: number;
  reserved: number;
  monthly: number;
  prepaid: number;
  expires: string | null;
  plan: (Offer & { id: string; status: "active" | "cancelled" | "overdue"; renews: string | null }) | null;
  catalog: Offer[];
  checkout_enabled: boolean;
  environment: "disabled" | "sandbox" | "production";
  enforced: boolean;
  cost: number;
  unit: 'duimp' | 'invoice';
  pending: { id: string; code: string; can_sync: boolean; url: string | null } | null;
  history: { id: string; date: string; label: string; credits: number; status: string }[];
};

export function useBilling(organizationId: string, refreshInterval = 0) {
  return useSWR<Billing>([billingUrl, organizationId], async () => {
    const data = await bffFetcher<Billing>(billingUrl);
    if (data.organization_id !== organizationId) throw new Error("A organização mudou. Atualize a página.");
    return data;
  }, { refreshInterval, revalidateOnFocus: true });
}

export async function billingAction(action: "checkout" | "cancel" | "abandon" | "sync", data: Billing, offer?: Offer) {
  return (await bffClient.post<{ url?: string; verified?: boolean }>(billingUrl, {
    action, organization_id: data.organization_id, code: offer?.code,
    order_id: action === 'cancel' ? data.plan?.id : data.pending?.id,
    cents: offer?.cents, credits: offer?.credits,
  })).data;
}

export function dateLabel(date: string) {
  return date.slice(0, 10).split("-").reverse().join("/");
}
