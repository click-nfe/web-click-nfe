import type {
  CreateImportProcessPayload,
  CreateNfeDocumentPlanPayload,
  DuimpSnapshotDetails,
  DuimpFetchResult,
  ImportProcessDashboardSummary,
  ImportProcessListParams,
  ImportProcessListResponse,
  ImportProcessRecord,
  NfeContextState,
  NfeDocumentPlan,
  GenerateNfeChildDraftsResult,
  GenerateNfeChildXmlsResult,
  NfeDraftDetail,
  NfeDraftValidation,
  NfeItemClassificationState,
  NfeWorkflowState,
  NfeSefazStatus,
  SefazConnection,
  SefazEnvironment,
  ResolveNfeContextPayload,
  SaveNfeItemClassificationsPayload,
  UpdateImportProcessPayload,
  UpdateNfeDraftPayload,
  UpdateNfeDraftItemPayload,
  AdjustNfeDraftItemTaxPayload,
} from "@/lib/api/import-process";
import { routes } from "@/lib/api/routes";
import { bffClient } from "@/lib/bff/client";

export function importProcessListUrl(params: ImportProcessListParams = {}) {
  const search = new URLSearchParams();
  if (params.status) search.set("status", params.status);
  if (params.source) search.set("source", params.source);
  if (params.importerId) search.set("importer_id", params.importerId);
  if (params.duimpNumber) search.set("duimp_number", params.duimpNumber);
  if (params.query) search.set("q", params.query);
  if (params.createdByMe) search.set("created_by_me", "true");
  if (params.limit !== undefined) search.set("limit", String(params.limit));
  if (params.offset !== undefined) search.set("offset", String(params.offset));

  const query = search.toString();
  return `${routes.bff.importProcess.list}${query ? `?${query}` : ""}`;
}

export async function listImportProcesses(params?: ImportProcessListParams) {
  const response = await bffClient.get<ImportProcessListResponse>(
    importProcessListUrl(params),
  );
  return response.data;
}

export async function getImportProcessDashboardSummary() {
  const response = await bffClient.get<ImportProcessDashboardSummary>(
    routes.bff.importProcess.dashboardSummary,
  );
  return response.data;
}

export async function createImportProcess(payload: CreateImportProcessPayload) {
  const response = await bffClient.post<ImportProcessRecord>(
    routes.bff.importProcess.list,
    payload,
  );
  return response.data;
}

export async function updateImportProcess(
  id: string,
  payload: UpdateImportProcessPayload,
) {
  const response = await bffClient.put<ImportProcessRecord>(
    routes.bff.importProcess.detail(id),
    payload,
  );
  return response.data;
}

export async function fetchProcessDuimp(id: string) {
  const response = await bffClient.post<DuimpFetchResult>(
    routes.bff.importProcess.duimpFetch(id),
  );
  return response.data;
}

export function duimpSnapshotUrl(id: string, snapshotId: string) {
  return routes.bff.importProcess.duimpSnapshot(id, snapshotId);
}

export async function getNfeWorkflowState(id: string) {
  const response = await bffClient.get<NfeWorkflowState>(
    routes.bff.importProcess.workflowState(id),
  );
  return response.data;
}

export function nfeContextUrl(id: string, snapshotId?: string) {
  const search = new URLSearchParams();
  if (snapshotId) search.set("duimp_snapshot_id", snapshotId);
  const query = search.toString();
  return `${routes.bff.importProcess.nfeContext(id)}${query ? `?${query}` : ""}`;
}

export async function resolveNfeContext(
  id: string,
  payload: ResolveNfeContextPayload,
) {
  const response = await bffClient.post<NfeContextState>(
    routes.bff.importProcess.nfeContext(id),
    payload,
  );
  return response.data;
}

export function itemClassificationsUrl(id: string, snapshotId?: string) {
  const search = new URLSearchParams();
  if (snapshotId) search.set("duimp_snapshot_id", snapshotId);
  const query = search.toString();
  return `${routes.bff.importProcess.itemClassifications(id)}${query ? `?${query}` : ""}`;
}

export async function saveNfeItemClassifications(
  id: string,
  payload: SaveNfeItemClassificationsPayload,
) {
  const response = await bffClient.put<NfeItemClassificationState>(
    routes.bff.importProcess.itemClassifications(id),
    payload,
  );
  return response.data;
}

export function nfeDocumentPlanUrl(id: string, snapshotId?: string) {
  const search = new URLSearchParams();
  if (snapshotId) search.set("duimp_snapshot_id", snapshotId);
  const query = search.toString();
  return `${routes.bff.importProcess.documentPlan(id)}${query ? `?${query}` : ""}`;
}

export async function createNfeDocumentPlan(
  id: string,
  payload: CreateNfeDocumentPlanPayload,
) {
  const response = await bffClient.post<NfeDocumentPlan>(
    routes.bff.importProcess.documentPlan(id),
    payload,
  );
  return response.data;
}

export async function generateNfeChildDrafts(id: string, snapshotId: string) {
  const response = await bffClient.post<GenerateNfeChildDraftsResult>(
    routes.bff.importProcess.drafts(id),
    { duimp_snapshot_id: snapshotId },
  );
  return response.data;
}

export function nfeDraftUrl(draftId: string) {
  return routes.bff.importProcess.draft(draftId);
}

export async function updateNfeDraft(draftId: string, payload: UpdateNfeDraftPayload) {
  const response = await bffClient.patch(routes.bff.importProcess.draft(draftId), payload);
  return response.data;
}

export async function updateNfeDraftItem(
  draftId: string,
  itemId: string,
  payload: UpdateNfeDraftItemPayload,
) {
  const response = await bffClient.patch(
    routes.bff.importProcess.draftItem(draftId, itemId),
    payload,
  );
  return response.data;
}

export async function adjustNfeDraftItemTax(
  draftId: string,
  itemId: string,
  payload: AdjustNfeDraftItemTaxPayload,
) {
  const response = await bffClient.patch(
    routes.bff.importProcess.draftItemTaxAdjustment(draftId, itemId),
    payload,
  );
  return response.data;
}

export async function validateNfeDraft(draftId: string) {
  const response = await bffClient.post<NfeDraftValidation>(
    routes.bff.importProcess.draftValidate(draftId),
  );
  return response.data;
}

export type { DuimpSnapshotDetails, NfeDraftDetail };

export async function generateNfeChildXmls(id: string, snapshotId: string) {
  const response = await bffClient.post<GenerateNfeChildXmlsResult>(
    routes.bff.importProcess.documentPlanXmls(id),
    { duimp_snapshot_id: snapshotId },
  );
  return response.data;
}

export function nfeChildXmlBundleUrl(id: string, snapshotId: string) {
  const search = new URLSearchParams({ duimp_snapshot_id: snapshotId });
  return `${routes.bff.importProcess.documentPlanXmls(id)}?${search}`;
}

export function nfeDraftXmlDownloadUrl(draftId: string, versionId: string) {
  return routes.bff.importProcess.draftXmlDownload(draftId, versionId);
}

export function unnumberedDraftXmlUrl(draftId: string) {
  return routes.bff.importProcess.draftUnnumberedXml(draftId);
}

export function unnumberedDanfePreviewUrl(draftId: string) {
  return routes.bff.importProcess.draftUnnumberedDanfePreview(draftId);
}

export function unnumberedChildXmlBundleUrl(id: string, snapshotId: string) {
  const search = new URLSearchParams({ duimp_snapshot_id: snapshotId });
  return `${routes.bff.importProcess.documentPlanUnnumberedXmls(id)}?${search}`;
}

export async function signNfeDraftXml(draftId: string, versionId: string, certificateId: string) {
  const response = await bffClient.post(
    routes.bff.importProcess.draftXmlSign(draftId, versionId),
    { certificate_id: certificateId },
  );
  return response.data;
}

export function danfePreviewUrl(draftId: string, versionId: string) {
  return routes.bff.importProcess.draftDanfePreview(draftId, versionId);
}

export function nfeSefazUrl(draftId: string) {
  return routes.bff.importProcess.draftSefaz(draftId);
}

export async function transmitNfe(draftId: string) {
  return (await bffClient.post<NfeSefazStatus>(routes.bff.importProcess.draftSefazTransmit(draftId))).data;
}

export async function checkNfeConnection(draftId: string, environment: SefazEnvironment) {
  return (await bffClient.post<SefazConnection>(
    routes.bff.importProcess.draftSefazConnection(draftId, environment),
  )).data;
}

export async function reconcileNfe(draftId: string) {
  return (await bffClient.post<NfeSefazStatus>(routes.bff.importProcess.draftSefazReconcile(draftId))).data;
}

export function authorizedNfeUrl(draftId: string) {
  return routes.bff.importProcess.draftAuthorizedXml(draftId);
}


export function authorizedDanfeUrl(draftId: string) {
  return routes.bff.importProcess.draftDanfe(draftId);
}


export async function assignDraftNumber(id: string, series: string, number: number,
  replace?: { series: string; number: number; updated_at: string | null }) {
  return (await bffClient.put<{ draft_id: string; series: string; number: number }>(
    routes.bff.importProcess.draftNumber(id), { series, number, ...(replace && { replace, confirmed: true }) },
  )).data;
}
