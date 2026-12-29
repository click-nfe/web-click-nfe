import { routes } from "@/lib/api/routes";
import { apiClient, bearerConfig } from "@/lib/api/server-client";

export type Correction = {
  id: string;
  sequence: number;
  correction: string;
  status: "pending" | "registered" | "rejected";
  protocol: string | null;
  registered_at: string | null;
  created_at: string;
  code: string | null;
  message: string | null;
};

export type CorrectionHistory = {
  access_key: string;
  series: string;
  number: number;
  next_sequence: number | null;
  blocked_reason: string | null;
  events: Correction[];
};

export type CorrectionAction =
  | { action: "send"; access_key: string; sequence: number; correction: string; confirmed: true }
  | { action: "reconcile"; access_key: string; id: string };

function endpoint(draftId: string) {
  return routes.backend.importProcess.draftSefaz(draftId) + "/corrections";
}

export async function corrections(token: string, id: string, action?: CorrectionAction) {
  const url = endpoint(id);
  const config = bearerConfig(token);
  const response = action
    ? await apiClient.post<CorrectionHistory>(url, action, config)
    : await apiClient.get<CorrectionHistory>(url, config);
  return response.data;
}

export function correctionDocument(token: string, id: string, event: string, kind: "xml" | "pdf") {
  return apiClient.get<ArrayBuffer>(endpoint(id) + "/" + encodeURIComponent(event) + "/" + kind, {
    ...bearerConfig(token), responseType: "arraybuffer",
  });
}
