import type { TrustSummary } from "@/lib/use-sign-test";

export type Inspection = { issuer: string; until: string; match: boolean; message: string };

// Public X.509 only. No fetch, key import, signing or persistence.
export async function inspectPublicFile(file: File, profile: TrustSummary): Promise<Inspection> {
  if (!/\.(cer|crt)$/i.test(file.name) || file.size < 1 || file.size > 32768) {
    throw new Error("Selecione um certificado público .cer ou .crt de até 32 KB. Não use o arquivo A1.");
  }

  const forge = (await import("node-forge")).default;
  const bytes = new Uint8Array(await file.arrayBuffer());
  try {
    let der: string;
    if (bytes[0] === 0x30) {
      der = forge.util.createBuffer(bytes).getBytes();
    } else {
      const pem = new TextDecoder().decode(bytes).trim();
      const body = /^-----BEGIN CERTIFICATE-----\s+([A-Za-z0-9+/=\s]+?)\s+-----END CERTIFICATE-----$/.exec(pem);
      if (!body) throw new Error();
      der = atob(body[1].replace(/\s/g, ""));
    }

    const leaf = forge.pki.certificateFromAsn1(forge.asn1.fromDer(der, true), true);
    const issuer = String(leaf.issuer.getField("CN")?.value || "Não identificado").slice(0, 160);
    const until = leaf.validity.notAfter.toISOString();
    const result = (message: string, match = false) => ({ issuer, until, match, message });
    const constraints = leaf.getExtension("basicConstraints") as { cA?: boolean } | undefined;
    if (constraints?.cA) return result("Você selecionou o certificado da autoridade. Use o certificado público da empresa.");
    if (Date.now() < +leaf.validity.notBefore) return result("O certificado ainda não entrou em vigor.");
    if (Date.now() >= +leaf.validity.notAfter) return result("O certificado está vencido.");
    const issuers = profile.issuers ?? [profile];
    for (const entry of issuers) {
      const ca = forge.pki.certificateFromAsn1(forge.asn1.fromDer(atob(entry.issuer_der), true));
      if (!leaf.isIssuer(ca)) continue;
      if (!(Date.now() < Date.parse(entry.expires_at))) return result("Atualize as listas antes de repetir a conferência.");
      let verified = false;
      try { verified = ca.verify(leaf); } catch { /* Mesmo nome com outra chave. */ }
      return verified ? result("Emissora compatível com o perfil da Click.", true)
        : result("Não foi possível confirmar a assinatura da emissora.");
    }
    if (profile.unavailable?.includes(issuer)) return result("Listas desta certificadora indisponíveis. Atualize e tente novamente.");
    return result("Esta emissora não consta no perfil atual. Informe à equipe somente o nome da emissora.");
  } catch {
    throw new Error("Não foi possível conferir o certificado. Use um único certificado público X.509 RSA em DER ou PEM.");
  } finally {
    bytes.fill(0);
  }
}
