// Browser only. Derive SignedInfo from the reviewed infNFe, never sign a server-supplied challenge.
import type { asn1, pki } from "node-forge";

const ns = "http://www.portalfiscal.inf.br/nfe";
const ds = "http://www.w3.org/2000/09/xmldsig#";
const c14n = "http://www.w3.org/TR/2001/REC-xml-c14n-20010315";
const text = new TextEncoder();
const binary = (v: string) => Uint8Array.from(v, c => c.charCodeAt(0));
const b64 = (v: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(v)));

export type Review = { canonical: string; key: string; version: number; expires_at: string; mode?: "a1" | "demo"; issuers?: string[] };

class HolderMismatch extends Error {}

export function inspect({ canonical, key }: Review) {
  const doc = new DOMParser().parseFromString(canonical, "application/xml");
  const node = doc.documentElement;
  if (node.localName !== "infNFe" || node.namespaceURI !== ns || doc.doctype
      || !/^\d{44}$/.test(key) || node.getAttribute("Id") !== "NFe" + key) {
    throw new Error("A chave da nota não confere.");
  }
  const read = (path: string) => node.querySelector(path)?.textContent || "";
  const cnpj = read("emit > CNPJ");
  if (cnpj !== key.slice(6, 20) || read("ide > mod") !== "55") throw new Error("Confira o emitente.");
  return {
    name: read("emit > xNome"), cnpj, supplier: read("dest > xNome"),
    number: read("ide > nNF"), series: read("ide > serie"), test: read("ide > tpAmb") === "2",
    amount: Number(read("total > ICMSTot > vNF")).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }),
  };
}

export async function signLocally(review: Review, file: File, password: string) {
  if (!window.isSecureContext || !crypto.subtle) throw new Error("Use um navegador atualizado com HTTPS.");
  if (!/\.(p12|pfx)$/i.test(file.name) || file.size > 2097152) throw new Error("Selecione o A1 .pfx ou .p12 de até 2 MB.");
  const info = inspect(review);
  const forge = (await import("node-forge")).default;
  const raw = new Uint8Array(await file.arrayBuffer());
  let bytes: Uint8Array<ArrayBuffer> | undefined;
  try {
    const p12 = forge.pkcs12.pkcs12FromAsn1(forge.asn1.fromDer(forge.util.createBuffer(raw)), true, password);
    const bags = p12.safeContents.flatMap(s => s.safeBags);
    const keys = bags.flatMap(b => b.key ? [b.key] : []);
    if (keys.length !== 1) throw new Error();
    const rsa = keys[0];
    const cert = bags.find(b => {
      const pub = b.cert?.publicKey as pki.rsa.PublicKey | undefined;
      return pub?.n?.equals(rsa.n) && pub.e.equals(rsa.e);
    })?.cert;
    if (!cert) throw new Error();
    if (review.mode !== "demo") {
      // Read ICP-Brasil OtherName locally before using the key or sharing a public certificate.
      const san = cert.getExtension("subjectAltName") as { altNames?: { type: number; value: string | asn1.Asn1[] }[] } | undefined;
      const oid = forge.asn1.oidToDer("2.16.76.1.3.3").getBytes();
      const holders = san?.altNames?.flatMap(({ type, value }) => {
        if (type !== 0 || !Array.isArray(value) || value[0]?.value !== oid) return [];
        const wrapped = value[1]?.value;
        return [Array.isArray(wrapped) ? wrapped[0]?.value : undefined];
      });
      if (holders?.length !== 1 || holders[0] !== info.cnpj) {
        throw new HolderMismatch("O A1 deve ter o mesmo CNPJ do emitente, incluindo a filial.");
      }
    }
    bytes = binary(forge.asn1.toDer(forge.pki.wrapRsaPrivateKey(forge.pki.privateKeyToAsn1(rsa))).getBytes());
    const algorithm = { name: "RSASSA-PKCS1-v1_5", hash: "SHA-1" };
    const key = await crypto.subtle.importKey("pkcs8", bytes, algorithm, false, ["sign"]);
    const digest = b64(await crypto.subtle.digest("SHA-1", text.encode(review.canonical)));
    // NF-e XMLDSig, inclusive canonicalization. Only the validated numeric key and digest vary.
    const signedInfo = `<SignedInfo xmlns="${ds}"><CanonicalizationMethod Algorithm="${c14n}"></CanonicalizationMethod>`
      + `<SignatureMethod Algorithm="${ds}rsa-sha1"></SignatureMethod><Reference URI="#NFe${review.key}">`
      + `<Transforms><Transform Algorithm="${ds}enveloped-signature"></Transform><Transform Algorithm="${c14n}"></Transform></Transforms>`
      + `<DigestMethod Algorithm="${ds}sha1"></DigestMethod><DigestValue>${digest}</DigestValue></Reference></SignedInfo>`;
    return {
      signature: b64(await crypto.subtle.sign(algorithm.name, key, text.encode(signedInfo))),
      cert: btoa(forge.asn1.toDer(forge.pki.certificateToAsn1(cert)).getBytes()),
    };
  } catch (error) {
    if (error instanceof HolderMismatch) throw error;
    throw new Error("Não foi possível abrir e assinar com este A1. Confira o arquivo e a senha.");
  } finally {
    bytes?.fill(0);
    raw.fill(0);
  }
}
