import { inspect, signLocally, type Review } from "@/lib/local-nfe-sign";

export function checkSample(review: Review) {
  const info = inspect(review);
  if (!info.test || review.key !== "41270112345678000195550770000000011123456788"
      || !review.canonical.includes("ENSAIO CLICK SEM VALOR FISCAL")) {
    throw new Error("Esta nota não corresponde à amostra da Click.");
  }
}

// Exercise the same local PKCS#12 reader as the customer, without ever accepting a real file.
export async function signSample(review: Review) {
  checkSample(review);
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
