import useSWR from "swr";

export const testEndpoint = "/api/sign-links/manage-test";
type Invitation = {
  id: string; status: "pending" | "expired" | "blocked" | "signed";
  expires_at: string; signed_at: string | null; pilot_cnpj?: string | null;
};
export type TrustSummary = {
  generation: string;
  expires_at: string;
  issuer_der: string;
  issuers?: { name: string; issuer_der: string; expires_at: string }[];
  unavailable?: string[];
  lists: { name: string; issued_at: string; next_update: string; records: number }[];
};
type TestInfo = {
  enabled: boolean; invite: Invitation | null; icp_ready: boolean; icp?: TrustSummary | null;
  supports_a1_test?: boolean; supports_candidates?: boolean;
};

export function useSignTest(admin: boolean, userId: string, poll = false) {
  return useSWR<TestInfo>(admin ? [testEndpoint, userId] : null, async () => {
    const response = await fetch(testEndpoint, { cache: "no-store", redirect: "error" });
    if (!response.ok) throw new Error("Teste indisponível.");
    return response.json();
  }, {
    refreshInterval: info => !poll || !info?.enabled ? 0 : info.invite?.status === "pending" ? 7000 : 60000,
    shouldRetryOnError: false,
  });
}
