export type DocumentFigures = { cif: string; base: string; icms: string };
export type PrReference = DocumentFigures & {
  duimp: string;
  invoice: string;
  items: Array<DocumentFigures & { number: string; ncm: string }>;
};

export type PrCommand = { updated_at: string } & (
  | { action: "preview"; reference: PrReference; reason?: never }
  | { action: "apply"; reference: PrReference; reason: string }
  | { action: "undo"; reason: string }
);

export function buildPrCommand(action: PrCommand["action"], updated_at: string, input: string, duimp: string, reason: string): PrCommand {
  if (action === "undo") return { action, updated_at, reason: reason.trim() };
  const reference = parsePrReference(input, duimp);
  // A justificativa só é solicitada após a comparação. A API valida seu
  // tamanho quando a chave é enviada, mesmo em uma simulação sem gravação.
  if (action === "preview") return { action, updated_at, reference };
  return { action, updated_at, reference, reason: reason.trim() };
}

function money(input: string, line: number) {
  if (!/^(?:[0-9]{1,13}|[0-9]{1,3}(?:\.[0-9]{3})+),[0-9]{2}$/.test(input)) {
    throw new Error("Linha " + line + ": use valores como 1.234,56 ou 1234,56.");
  }
  return input.replaceAll(".", "").replace(",", ".");
}

export function parsePrReference(input: string, current: string): PrReference {
  const lines = input.trim().split(/\r?\n/).map((line, i) => {
    const parts = line.split(/[;\t]/).map(value => value.trim());
    if (parts.length !== 5) throw new Error("Linha " + (i + 1) + ": informe os cinco campos.");
    return parts;
  });
  const [header, ...items] = lines;
  const duimp = header[0].replace("-", "");
  if (!/^\d{2}BR\d{11}$/.test(duimp) || duimp !== current.replace("-", "")) {
    throw new Error("A DUIMP informada não corresponde a esta nota.");
  }
  if (!items.length || items.length > 990) throw new Error("Informe os itens da nota, um por linha.");
  const seen = new Set<string>();
  return {
    duimp, cif: money(header[1], 1), base: money(header[2], 1),
    icms: money(header[3], 1), invoice: money(header[4], 1),
    items: items.map(([number, ncm, cif, base, icms], index) => {
      const line = index + 2;
      if (!/^[1-9]\d{0,4}$/.test(number) || seen.has(number) || !/^\d{8}$/.test(ncm)) {
        throw new Error("Linha " + line + ": confira o número do item, duplicidade e a NCM de 8 dígitos.");
      }
      seen.add(number);
      return { number, ncm, cif: money(cif, line), base: money(base, line), icms: money(icms, line) };
    }),
  };
}
