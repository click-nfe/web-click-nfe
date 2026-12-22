import type { NfeDraftSummary, NfeSefazStatus } from "./api/import-process";

export function xmlIsFresh(draft: NfeDraftSummary) {
  const xml = draft.latest_xml;
  if (!xml) return false;
  if (draft.signed_xml?.version_number === xml.version_number && draft.signed_xml.xsd_valid === true) return true;
  const editedAt = Date.parse(draft.updated_at ?? "");
  const generatedAt = Date.parse(xml.generated_at ?? "");
  return !Number.isFinite(editedAt) || (Number.isFinite(generatedAt) && editedAt <= generatedAt);
}

export function fileStage(draft: NfeDraftSummary, sefaz?: NfeSefazStatus) {
  if (draft.status === "cancelled") return { kind: "none", label: "Nota cancelada" } as const;
  if (sefaz?.status === "authorized" || draft.status === "authorized") {
    return { kind: "authorized", label: "Autorizada", pdf: Boolean(sefaz?.authorized_xml_version_id) } as const;
  }
  if (draft.signed_xml) {
    const status = sefaz?.status;
    const label = status === "denied" ? "Uso denegado" :
      status === "rejected" || draft.status === "rejected" ? "Rejeitada" :
      draft.status === "transmitted" || (status && ["submission_pending", "submitted", "processing"].includes(status))
        ? "Em processamento" : "Assinada";
    return { kind: "signed", label, id: draft.signed_xml.id, pdf: draft.signed_xml.xsd_valid === true } as const;
  }
  if (draft.latest_xml && xmlIsFresh(draft)) {
    return { kind: "unsigned", label: draft.latest_xml.xsd_valid ? "Rascunho" : "XML sem validação",
      id: draft.latest_xml.id, pdf: draft.latest_xml.xsd_valid === true } as const;
  }
  if (!draft.number && !draft.access_key && !draft.validation_errors?.length) {
    return { kind: "working", label: "Rascunho sem nº", pdf: true } as const;
  }
  return { kind: "none", label: draft.validation_errors?.length ? "Revise a etapa 6" : "Gere o XML na etapa 7" } as const;
}
