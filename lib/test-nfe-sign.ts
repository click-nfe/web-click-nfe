import { inspect, signLocally, type Review } from "@/lib/local-nfe-sign";
import { isValidCnpj } from "@/lib/client-display";

const demoKey = "41270112345678000195550770000000011123456788";
// SHA-256 of the canonical infNFe in API app/resources/sign_test.xml before invite substitution.
// Only the CNPJ, matching key/DV and one UUID in the test marker may vary.
const templateHash = "1525cad6b881c8f20986710a310bb1dd76e5931d81dc5e2b994ee26dfcc5a0a9";

export async function checkSample(review: Review) {
  const info = inspect(review);
  const invalid = new Error("Esta nota não corresponde à amostra da Click.");
  if (!info.test || review.version !== 1 || !window.isSecureContext || !crypto.subtle) throw invalid;
  if (review.mode !== "a1") {
    if ((review.mode && review.mode !== "demo") || review.key !== demoKey
        || !review.canonical.includes("ENSAIO CLICK SEM VALOR FISCAL - ")) throw invalid;
    return;
  }
  if (!isValidCnpj(info.cnpj) || info.cnpj === demoKey.slice(6, 20)
      || review.key.slice(0, 6) !== demoKey.slice(0, 6) || review.key.slice(20, -1) !== demoKey.slice(20, -1)) throw invalid;
  const marker = /ENSAIO CLICK SEM VALOR FISCAL - A1 - [a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}</;
  if (!marker.test(review.canonical)) throw invalid;
  const original = review.canonical
    .replace(`Id="NFe${review.key}"`, `Id="NFe${demoKey}"`)
    .replace(`<CNPJ>${info.cnpj}</CNPJ>`, `<CNPJ>${demoKey.slice(6, 20)}</CNPJ>`)
    .replace(`<cDV>${review.key.at(-1)}</cDV>`, "<cDV>8</cDV>")
    .replace(marker, "ENSAIO CLICK SEM VALOR FISCAL - __INVITE__<");
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(original)));
  if (Array.from(hash, byte => byte.toString(16).padStart(2, "0")).join("") !== templateHash) throw invalid;
}

export async function signPilot(review: Review, file: File, password: string) {
  if (review.mode !== "a1") throw new Error("Este convite não permite usar o A1.");
  await checkSample(review);
  return signLocally(review, file, password);
}

// Exercise the same local PKCS#12 reader as the customer, without ever accepting a real file.
export async function signSample(review: Review) {
  if (review.mode === "a1") throw new Error("Este convite exige o A1 do cliente.");
  await checkSample(review);
  if (!window.isSecureContext || !crypto.subtle) throw new Error("Use um navegador atualizado com HTTPS.");
  const forge = (await import("node-forge")).default;
  const pair = await crypto.subtle.generateKey({
    name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256",
  }, true, ["sign", "verify"]);
  const raw = new Uint8Array(await crypto.subtle.exportKey("pkcs8", pair.privateKey));
  let pfx: Uint8Array<ArrayBuffer> | undefined;
  try {
    const key = forge.pki.privateKeyFromAsn1(forge.asn1.fromDer(forge.util.createBuffer(raw)));
    const cert = forge.pki.createCertificate();
    cert.publicKey = forge.pki.setRsaPublicKey(key.n, key.e);
    cert.serialNumber = "01" + crypto.randomUUID().replaceAll("-", "");
    cert.validity.notBefore = new Date(Date.now() - 5 * 60_000);
    cert.validity.notAfter = new Date(Date.now() + 30 * 60_000);
    const name = [{ name: "commonName", value: "CLICK TESTE SEM VALOR FISCAL:12345678000195" }];
    cert.setSubject(name);
    cert.setIssuer(name);
    cert.sign(key, forge.md.sha256.create());
    const password = crypto.randomUUID();
    const store = forge.pkcs12.toPkcs12Asn1(key, [cert], password, { algorithm: "aes256" });
    pfx = Uint8Array.from(forge.asn1.toDer(store).getBytes(), c => c.charCodeAt(0));
    return await signLocally(review, new File([pfx], "teste.p12"), password);
  } finally {
    raw.fill(0);
    pfx?.fill(0);
  }
}
