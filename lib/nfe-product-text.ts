// Contar a representação que a API gravará, sem cortar o texto ao colar.
export function productText(value: string) {
  return value.normalize("NFC").trim()
    .replace(/\r\n|[\r\n\t\u00a0\u2007\u202f]/g, " ")
    .replace(/[‐‑‒–—―]/g, "-").replace(/[‘’]/g, "'").replace(/[“”]/g, '"')
    .replace(/(\d) *Ω(?![\p{L}\p{N}_])/gu, "$1 OHMS")
    .replace(/(\d *)μ(?=[a-zA-Z])/g, "$1µ");
}

export function productTextError(value: string, field: "description" | "additional_info") {
  const text = productText(value);
  const main = field === "description";
  const label = main ? "Descrição do produto" : "Complemento do item";
  const limit = main ? 120 : 500;
  if (main && !text) return "Informe a descrição do produto.";
  const chars = Array.from(text);
  if (chars.length > limit) return label + ": " + chars.length + " caracteres. Máximo de " + limit + ".";
  const invalid = chars.find(c => c < " " || c > "ÿ" || (c >= "\x7f" && c <= "\x9f"));
  return invalid ? label + ": substitua o caractere “" + invalid + "”, incompatível com a NF-e." : "";
}
