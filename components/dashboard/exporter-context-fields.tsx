import { CountrySearch } from "@/components/dashboard/fiscal-reference-search";
import { exporterError, exporterFields, exporterPaths, type ExporterForm, type ExporterField } from "@/lib/exporter-fields";

export function ExporterContextFields({ title, group, values, activeOn, disabled, onChange }: {
  title: string; group: string; values: ExporterForm; activeOn?: string | null; disabled: boolean;
  onChange: (patch: Partial<ExporterForm>) => void;
}) {
  const countryFields: ExporterField[] = ["country_name", "country_code", "country_iso_alpha_2"];
  const countryError = countryFields.map(path => exporterError(path, values[path])).find(Boolean);
  return <fieldset className="space-y-4 rounded-xl border border-border p-4" disabled={disabled}>
    <legend className="px-2 font-semibold">{title}</legend>
    <div className="grid gap-4 sm:grid-cols-2">
      {exporterPaths.filter(path => !countryFields.includes(path)).map(path => {
        const [label, , max] = exporterFields[path];
        const error = exporterError(path, values[path]);
        return <label key={path} data-field={group + "." + path}><span className="field-label">{label}{path === "name" ? " *" : ""}</span>
          <input className="field-input" readOnly={path === "address.city_name"} value={values[path]} aria-invalid={!!error} onChange={e => onChange({ [path]: e.target.value })} />
          <span className={error ? "text-xs text-destructive" : "text-xs text-muted-foreground"}>{path === "address.city_name" ? "Informe a cidade estrangeira no complemento." : error || `${Array.from(values[path].trim()).length}/${max}`}</span>
        </label>;
      })}
    </div>
    <div data-field={countryFields.map(path => group + "." + path).join(" ")}>
      <CountrySearch value={values.country_name} selectedCode={values.country_code} activeOn={activeOn}
        disabled={disabled} onQueryChange={name => onChange({country_name: name, country_code: "", country_iso_alpha_2: ""})}
        onSelect={c => onChange({country_name: c.name, country_code: c.bacen_code, country_iso_alpha_2: c.iso_alpha_2 ?? ""})} />
      {countryError && <span className="text-xs text-destructive">{countryError}</span>}
    </div>
  </fieldset>;
}
