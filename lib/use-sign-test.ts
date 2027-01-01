import useSWR from "swr";

export const testEndpoint = "/api/sign-links/manage-test";
type Invitation = { id: string; status: "pending" | "expired" | "blocked" | "signed"; expires_at: string; signed_at: string | null };
type TestInfo = { enabled: boolean; invite: Invitation | null; icp_ready: boolean };

export function useSignTest(admin: boolean, userId: string, poll = false) {
  return useSWR<TestInfo>(admin ? [testEndpoint, userId] : null, async () => {
    const response = await fetch(testEndpoint, { cache: "no-store", redirect: "error" });
    if (!response.ok) throw new Error("Teste indisponível.");
    return response.json();
  }, {
    refreshInterval: info => poll && info?.invite?.status === "pending" ? 7000 : 0,
    shouldRetryOnError: false,
  });
}
