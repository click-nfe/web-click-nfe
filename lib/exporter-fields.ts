export const exporterFields = {
  name: ["Nome / razão social", 2, 60],
  foreign_id: ["Identificação no exterior", 0, 20],
  country_name: ["País", 2, 60],
  country_code: ["Código BACEN", 4, 4],
  country_iso_alpha_2: ["Sigla do país", 2, 2],
  "address.street": ["Logradouro", 2, 60],
  "address.number": ["Número", 1, 60],
  "address.complement": ["Complemento", 1, 60],
  "address.district": ["Bairro / distrito", 2, 60],
  "address.city_name": ["Município da NF-e", 2, 60],
} as const;

export type ExporterField = keyof typeof exporterFields;
export type ExporterForm = Record<ExporterField, string>;
export const exporterPaths = Object.keys(exporterFields) as ExporterField[];
export type ExporterSupplier = {
  name?: string | null; foreign_id?: string | null; code?: string | null;
  country_name?: string | null; country_code?: string | null; country_iso_alpha_2?: string | null;
  address?: Record<string, string | null> | null;
};
export type ExporterBlock = {
  supplier: ExporterSupplier; issues: Record<string, string>; sources: Record<string, string>; item_count: number;
};
// Older captures and drafts can still hold the foreign city in xMun.
export function exporterComplement(originalCity: string, extra: string) {
  const city = originalCity.trim();
  const complement = extra.trim();
  if (!city || city.toUpperCase() === "EXTERIOR") return complement;
  const escaped = city.replace(/[.*+?^{}$()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+");
  const present = new RegExp("(?<![\\p{L}\\p{N}_])" + escaped + "(?![\\p{L}\\p{N}_])", "iu");
  return present.test(complement) ? complement : [complement, city].filter(Boolean).join(" - ");
}

export function exporterForm(supplier: ExporterSupplier): ExporterForm {
  const fields = Object.fromEntries(exporterPaths.map(path => [path, String(
    (path.startsWith("address.") ? supplier.address?.[path.slice(8)] : supplier[path as keyof ExporterSupplier]) ?? ""
  )])) as ExporterForm;
  fields["address.complement"] = exporterComplement(
    fields["address.city_name"] || supplier.address?.municipio || supplier.address?.nomeCidade || "",
    fields["address.complement"] || supplier.address?.complemento || "",
  );
  fields["address.city_name"] = "EXTERIOR";
  return fields;
}
export function exporterError(path: ExporterField, input: string) {
  const value = input.trim();
  const [label, min, max] = exporterFields[path];
  if (!value) return ["name", "country_name", "country_code"].includes(path) ? `${label}: preenchimento obrigatório.` : "";
  const length = Array.from(value).length;
  if (length < min || length > max) return `${label}: ${length} caracteres. Informe de ${min} a ${max}.`;
  if (path === "country_code" && !/^(?!0000)\d{4}$/.test(value)) return "Selecione o país na lista para preencher o código BACEN.";
  if (path === "country_iso_alpha_2" && !/^[a-z]{2}$/i.test(value)) return "Sigla do país inválida.";
  return "";
}
export function focusField(path: string) {
  requestAnimationFrame(() => {
    const input = document.querySelector<HTMLElement>(
    `[data-field~="${CSS.escape(path)}"] :is(input,select,textarea)`
  );
    input?.closest("details")?.setAttribute("open", "");
    input?.focus();
  });
}
