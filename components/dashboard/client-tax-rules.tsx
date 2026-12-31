"use client";

import axios from "axios";
import {
  AlertTriangle,
  Beaker,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CircleOff,
  LoaderCircle,
  LockKeyhole,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Scale,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { FormEvent, useState } from "react";
import useSWR from "swr";

import type {
  ClientImportTaxRule,
  ClientImportTaxRuleDiagnostic,
  ClientImportTaxRuleDiagnostics,
  ClientImportTaxRulePayload,
  ImportModality,
  ImportPurpose,
  ImportTaxConfiguration,
  ImportTaxRuleSimulation,
  ImportTaxRuleSimulationPayload,
  NcmScopeType,
  TaxRegime,
} from "@/lib/api/client-import-tax-rule";
import type { ClientFiscalProfile } from "@/lib/api/client-fiscal-profile";
import type { ClientRecord } from "@/lib/api/client-record";
import { routes } from "@/lib/api/routes";
import { bffErrorMessage, bffFetcher } from "@/lib/bff/client";
import { decimalInput } from "@/lib/decimal-input";
import { getClientFiscalProfile } from "@/lib/bff/client-fiscal-profile";
import {
  createClientImportTaxRule,
  deactivateClientImportTaxRule,
  simulateClientImportTaxRule,
  updateClientImportTaxRule,
} from "@/lib/bff/client-import-tax-rule";
import { Sheet } from "@/components/ui/sheet";

const purposeLabels: Record<ImportPurpose, string> = {
  resale: "Comercialização",
  industrialization: "Industrialização",
  fixed_asset: "Ativo imobilizado",
  use_consumption: "Uso ou consumo",
};

const modalityLabels: Record<ImportModality, string> = {
  direct: "Importação própria",
  on_behalf: "Conta e ordem",
  by_order: "Encomenda",
};

const regimeLabels: Record<TaxRegime, string> = {
  "1": "Simples Nacional",
  "2": "Simples Nacional — excesso de sublimite",
  "3": "Regime Normal",
};

const scopeLabels: Record<NcmScopeType, string> = {
  all: "Todos os NCMs",
  prefix: "Capítulo ou posição",
  exact: "NCM específico",
};

const mismatchLabels: Record<string, string> = {
  item_selection_only: "somente por item",
  issuer_state: "UF emitente diferente",
  import_purpose: "finalidade diferente",
  import_modality: "modalidade diferente",
  tax_regime: "regime tributário diferente",
  effective_from: "a regra ainda não está vigente",
  effective_until: "a vigência da regra terminou",
  ncm_pattern: "NCM fora do escopo",
};

const csosnLabels: Record<string, string> = {
  "102": "102 · Tributada sem permissão de crédito",
  "103": "103 · Isenção por faixa de receita bruta",
  "300": "300 · Imune",
  "400": "400 · Não tributada pelo Simples Nacional",
  "900": "900 · Outros, com ICMS próprio e sem ST ou crédito",
};

const icmsCstLabels: Record<string, string> = {
  "00": "00 — Tributada integralmente",
  "10": "10 — Tributada com cobrança por ST",
  "20": "20 — Com redução de base de cálculo",
  "30": "30 — Isenta ou não tributada com cobrança por ST",
  "40": "40 — Isenta",
  "41": "41 — Não tributada",
  "50": "50 — Suspensão",
  "51": "51 — Diferimento",
  "60": "60 — ICMS cobrado anteriormente por ST",
  "70": "70 — Redução de base com cobrança por ST",
  "90": "90 — Outras",
};

const originLabels: Record<string, string> = {
  "0": "0 — Nacional",
  "1": "1 — Estrangeira, importação direta",
  "2": "2 — Estrangeira, mercado interno",
  "3": "3 — Nacional, conteúdo de importação superior a 40%",
  "4": "4 — Nacional, produção conforme processos básicos",
  "5": "5 — Nacional, conteúdo de importação até 40%",
  "6": "6 — Estrangeira, importação direta sem similar nacional",
  "7": "7 — Estrangeira, mercado interno sem similar nacional",
  "8": "8 — Nacional, conteúdo de importação superior a 70%",
};

const states = [
  "AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MT",
  "MS", "MG", "PA", "PB", "PR", "PE", "PI", "RJ", "RN", "RS", "RO",
  "RR", "SC", "SP", "SE", "TO",
];

type RuleFormValues = {
  name: string;
  issuerState: string;
  importPurpose: ImportPurpose;
  importModality: "" | ImportModality;
  taxRegime: "" | TaxRegime;
  ncmScopeType: NcmScopeType;
  ncmPatterns: string;
  priority: string;
  effectiveFrom: string;
  effectiveUntil: string;
  active: boolean;
  itemSelectionOnly: boolean;
  cfop: string;
  icmsOrigin: string;
  icmsCode: string;
  icmsRate: string;
  grossUpRate: string;
  baseReductionRate: string;
  defermentRate: string;
  benefitCode: string;
  prArt459: boolean;
  stBaseMethod: "4" | "6";
  stMvaRate: string;
  stBaseReductionRate: string;
  stRate: string;
  retainedStBase: string;
  retainedStRate: string;
  retainedStValue: string;
  taxTreatmentConfirmed: boolean;
};

function digits(value: string, limit: number) {
  return value.replace(/\D/g, "").slice(0, limit);
}

function optionalRate(value: string) {
  try {
    return decimalInput(value, "Valor da regra tributária", true) ?? "";
  } catch {
    return value.trim(); // A validação do formulário aponta o campo fora do intervalo.
  }
}

function patternsFrom(value: string) {
  return Array.from(
    new Set(
      value
        .split(/[\s,;]+/)
        .map((item) => digits(item, 8))
        .filter(Boolean),
    ),
  ).sort();
}

function formValues(
  rule: ClientImportTaxRule | null,
  profile: ClientFiscalProfile | null,
  client: ClientRecord,
): RuleFormValues {
  const clientRegime = client.regime_tributacao;
  const taxRegime: RuleFormValues["taxRegime"] =
    rule?.tax_regime ?? profile?.tax_regime ??
    (clientRegime === "1" || clientRegime === "2" || clientRegime === "3" ? clientRegime : "");
  const configuration = rule?.configuration_json;
  const needsReview = taxRegime === "1" && !configuration?.icms_csosn;
  return {
    name: rule?.name ?? "",
    issuerState: rule?.issuer_state ?? profile?.state ?? "",
    importPurpose: rule?.import_purpose ?? "resale",
    importModality: rule?.import_modality ?? "",
    taxRegime,
    ncmScopeType: rule?.ncm_scope_type ?? "all",
    ncmPatterns: rule?.ncm_patterns.join("\n") ?? "",
    priority: String(rule?.priority ?? 100),
    effectiveFrom: rule?.effective_from ?? "",
    effectiveUntil: rule?.effective_until ?? "",
    active: rule?.active ?? true,
    itemSelectionOnly: configuration?.item_selection_only ?? false,
    cfop: String(configuration?.cfop ?? "3102"),
    icmsOrigin: String(configuration?.icms_origin ?? "1"),
    icmsCode: taxRegime === "1"
      ? configuration?.icms_csosn ?? ""
      : String(configuration?.icms_cst ?? "90").padStart(2, "0"),
    icmsRate: needsReview ? "" : String(configuration?.icms_rate ?? ""),
    grossUpRate: String(configuration?.icms_gross_up_rate ?? ""),
    baseReductionRate: needsReview ? "" : String(configuration?.icms_base_reduction_rate ?? ""),
    defermentRate: String(configuration?.icms_deferment_rate ?? ""),
    benefitCode: String(configuration?.icms_benefit_code ?? ""),
    prArt459: configuration?.icms_pr_art459 === true,
    stBaseMethod: configuration?.icms_st_base_method === "6" ? "6" : "4",
    stMvaRate: String(configuration?.icms_st_mva_rate ?? ""),
    stBaseReductionRate: String(configuration?.icms_st_base_reduction_rate ?? ""),
    stRate: String(configuration?.icms_st_rate ?? ""),
    retainedStBase: String(configuration?.icms_st_retained_base ?? ""),
    retainedStRate: String(configuration?.icms_st_retained_rate ?? ""),
    retainedStValue: String(configuration?.icms_st_retained_value ?? ""),
    taxTreatmentConfirmed: !needsReview && Boolean(
      configuration?.icms_tax_treatment_confirmed,
    ),
  };
}

function apiErrorMessage(error: unknown) {
  if (axios.isAxiosError(error)) {
    const body = error.response?.data as
      | {
          message?: string;
          error?: string;
          messages?: Record<string, string[] | Record<string, string[]>>;
        }
      | undefined;
    if (body?.message) return body.message;
    if (body?.messages) {
      const first = Object.values(body.messages)[0];
      if (Array.isArray(first)) return first[0] ?? "Revise os campos informados.";
      if (first && typeof first === "object") {
        const nested = Object.values(first)[0];
        if (Array.isArray(nested)) return nested[0] ?? "Revise os campos informados.";
      }
    }
  }
  return bffErrorMessage(error);
}

function formatDate(value: string | null) {
  if (!value) return null;
  return new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC" }).format(
    new Date(`${value}T00:00:00Z`),
  );
}

function scopeDescription(rule: ClientImportTaxRule) {
  if (rule.ncm_scope_type === "all") return "Todos os NCMs";
  return rule.ncm_patterns.join(", ");
}

function icmsDescription(configuration: ImportTaxConfiguration) {
  const parts = [configuration.icms_csosn ? `CSOSN ${configuration.icms_csosn}` : `CST ${configuration.icms_cst ?? "—"}`];
  if (configuration.icms_benefit_code) parts.push(`cBenef ${configuration.icms_benefit_code}`);
  if (configuration.icms_pr_art459) {
    parts.push("Art. 459 · carga de 6%");
    if (!configuration.icms_tax_treatment_confirmed) parts.push("Conferência pendente");
  }
  if (configuration.icms_gross_up_rate) parts.push(`${configuration.icms_gross_up_rate}% na composição da base`);
  if (configuration.icms_rate) parts.push(`${configuration.icms_rate}% próprio`);
  if (configuration.icms_base_reduction_rate) parts.push(`redução ${configuration.icms_base_reduction_rate}%`);
  if (configuration.icms_st_rate) parts.push(`ST ${configuration.icms_st_rate}%`);
  if (configuration.icms_st_mva_rate) parts.push(`MVA ${configuration.icms_st_mva_rate}%`);
  if (configuration.icms_st_retained_value) parts.push(`ST retido R$ ${configuration.icms_st_retained_value}`);
  return parts.join(" · ");
}

const prCode = "PR830131";

function zeroHighlight(values: RuleFormValues) {
  return values.icmsCode === "90" && /^0+(?:[.,]0+)?$/.test(values.icmsRate.trim());
}

function acceptsArt459(values: RuleFormValues) {
  return values.issuerState === "PR" && values.taxRegime === "3" && values.icmsCode === "51";
}

function RuleForm({
  client,
  supportsItemSelection,
  profile,
  rule,
  onCancel,
  onSaved,
  embedded = false,
}: {
  client: ClientRecord;
  supportsItemSelection: boolean;
  profile: ClientFiscalProfile | null;
  rule: ClientImportTaxRule | null;
  onCancel: () => void;
  onSaved: (message: string) => Promise<void>;
  embedded?: boolean;
}) {
  const [values, setValues] = useState(() => formValues(rule, profile, client));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function setValue<K extends keyof RuleFormValues>(
    field: K,
    value: RuleFormValues[K],
  ) {
    setValues((current) => {
      const next = { ...current, [field]: value };
      if (field === "taxRegime" && (current.taxRegime === "1") !== (value === "1")) {
        next.icmsCode = value === "1" ? "" : "90";
        next.grossUpRate = "";
        next.defermentRate = "";
      }
      if (field === "taxRegime" || (field === "icmsCode" && current.taxRegime === "1")) {
        next.icmsRate = "";
        next.baseReductionRate = "";
      }
      if (field === "prArt459" && value === true) {
        next.baseReductionRate = "";
        next.defermentRate = "";
        next.grossUpRate = "";
        next.benefitCode = prCode;
      }
      if (current.prArt459 && (!acceptsArt459(next) || !next.prArt459)) {
        next.prArt459 = false;
        next.benefitCode = "";
      }
      if (field !== "taxTreatmentConfirmed" && (
        next.taxRegime === "1" || field === "taxRegime" || field === "benefitCode"
        || next.benefitCode || current.prArt459 || zeroHighlight(current) || zeroHighlight(next)
      )) {
        next.taxTreatmentConfirmed = false;
      }
      return next;
    });
    setError(null);
  }

  function validate() {
    if (!values.name.trim()) return "Informe um nome para identificar a regra.";
    if (!states.includes(values.issuerState)) return "Selecione a UF emitente.";
    if (!/^\d{4}$/.test(values.cfop)) return "O CFOP deve conter 4 dígitos.";

    const priority = Number(values.priority);
    if (!Number.isInteger(priority) || priority < 0 || priority > 1_000_000) {
      return "A prioridade deve ser um número inteiro entre 0 e 1.000.000.";
    }

    const patterns = patternsFrom(values.ncmPatterns);
    if (values.ncmScopeType !== "all" && patterns.length === 0) {
      return "Informe ao menos um NCM para o escopo selecionado.";
    }
    if (
      values.ncmScopeType === "exact" &&
      patterns.some((pattern) => pattern.length !== 8)
    ) {
      return "No escopo específico, cada NCM deve possuir 8 dígitos.";
    }
    if (
      values.ncmScopeType === "prefix" &&
      patterns.some((pattern) => pattern.length < 2 || pattern.length > 7)
    ) {
      return "Capítulos e posições devem possuir entre 2 e 7 dígitos.";
    }

    if (values.taxRegime === "1" && !Object.hasOwn(csosnLabels, values.icmsCode)) {
      return "Selecione o CSOSN informado pela equipe fiscal.";
    }
    const ownRateRequired = ["00", "10", "20", "70", "90", "900"].includes(values.icmsCode);
    const reductionRequired = ["20", "70"].includes(values.icmsCode);
    const usesSt = ["10", "30", "70"].includes(values.icmsCode);
    const retainedSt = values.icmsCode === "60";
    const numericValue = (value: string) => Number(optionalRate(value));
    const validRange = (value: string, minimum: number, maximum: number) => {
      if (!value.trim()) return false;
      const parsed = numericValue(value);
      return Number.isFinite(parsed) && parsed >= minimum && parsed <= maximum;
    };
    const code = values.benefitCode.trim();
    if (code && code !== "SEM CBENEF" && (
      !/^[A-Z]{2}[A-Z0-9]{6}(?:[A-Z0-9]{2})?$/.test(code) || !code.startsWith(values.issuerState)
    )) return "Confira o cBenef: 8 ou 10 caracteres, começando pela UF emitente.";
    if (code === prCode && !values.prArt459) return "Para PR830131, use Regime Normal, CST 51 e selecione o art. 459.";
    if (values.prArt459) {
      if (!acceptsArt459(values) || code !== prCode) return "Confira a configuração do art. 459 do Paraná.";
      if (values.importPurpose !== "resale" || values.importModality !== "direct" || values.cfop !== "3102"
        || values.ncmScopeType !== "exact" || !["1", "6"].includes(values.icmsOrigin)) {
        return "Art. 459: selecione comercialização, importação própria, NCM específico, CFOP 3102 e origem 1 ou 6.";
      }
      if (!validRange(values.icmsRate, 6.0001, 99.9999)) return "Informe a alíquota integral, superior a 6% e inferior a 100%.";
    }
    if (values.icmsCode === "90" && values.grossUpRate.trim() && !validRange(values.grossUpRate, 0.0001, 99.9999)) {
      return "A alíquota de composição da base deve ser maior que 0 e menor que 100%.";
    }
    if (values.icmsCode === "900" && (!validRange(values.icmsRate, 0.0001, 99.9999)
      || (values.baseReductionRate && !validRange(values.baseReductionRate, 0, 99.9999)))) {
      return "CSOSN 900: informe alíquota maior que 0 e menor que 100%. A redução é opcional e deve ser inferior a 100%.";
    }
    if (zeroHighlight(values)) {
      if (values.issuerState !== "PR" || values.taxRegime !== "3" ||
          values.importModality !== "direct" || values.ncmScopeType !== "exact") {
        return "CST 90 com destaque zero: selecione PR, Regime Normal, importação própria e NCM específico.";
      }
      if (!validRange(values.grossUpRate, 0.0001, 99.9999) ||
          !/^\d+(?:[.,]\d{1,4})?$/.test(values.grossUpRate.trim())) {
        return "Informe a alíquota para compor a base por dentro, com até quatro casas decimais.";
      }
      if (!values.taxTreatmentConfirmed) return "Confira o tratamento fiscal antes de salvar o destaque zero.";
    } else if (ownRateRequired && !validRange(values.icmsRate, 0.0001, 99.9999)) {
      return "Informe uma alíquota nominal maior que zero e menor que 100%.";
    }
    if (!ownRateRequired && ["51"].includes(values.icmsCode) && values.icmsRate && !validRange(values.icmsRate, 0, 100)) {
      return "A alíquota nominal deve estar entre 0% e 100%.";
    }
    if (reductionRequired && !validRange(values.baseReductionRate, 0.0001, 100)) {
      return "Para este CST, informe a redução da base de cálculo.";
    }
    if (values.icmsCode === "51" && values.baseReductionRate && !validRange(values.baseReductionRate, 0, 100)) {
      return "A redução da base deve estar entre 0% e 100%.";
    }
    if (values.icmsCode === "51" && values.defermentRate && !validRange(values.defermentRate, 0, 100)) {
      return "O diferimento deve estar entre 0% e 100%.";
    }
    if (usesSt) {
      if (!validRange(values.stRate, 0.0001, 100)) return "Informe a alíquota do ICMS-ST.";
      if (values.stBaseMethod === "4" && !validRange(values.stMvaRate, 0, 999.9999)) {
        return "Informe a margem de valor agregado (MVA) para a base de ICMS-ST.";
      }
      if (values.stBaseReductionRate && !validRange(values.stBaseReductionRate, 0, 100)) {
        return "A redução da base de ICMS-ST deve estar entre 0% e 100%.";
      }
    }
    if (retainedSt) {
      if (!validRange(values.retainedStBase, 0, Number.MAX_SAFE_INTEGER)) return "Informe a base de ICMS-ST retido.";
      if (!validRange(values.retainedStRate, 0, 100)) return "Informe a alíquota de ICMS-ST retido.";
      if (!validRange(values.retainedStValue, 0, Number.MAX_SAFE_INTEGER)) return "Informe o valor de ICMS-ST retido.";
    }
    const reduction = Number(optionalRate(values.baseReductionRate) || 0);
    const deferment = Number(optionalRate(values.defermentRate) || 0);
    if (values.icmsCode === "51" && reduction > 0 && deferment > 0) {
      return "Redução de base e diferimento não podem ser aplicados juntos.";
    }
    if (
      values.effectiveFrom &&
      values.effectiveUntil &&
      values.effectiveUntil < values.effectiveFrom
    ) {
      return "A data final da vigência não pode ser anterior à data inicial.";
    }
    return null;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }

    const configuration: ImportTaxConfiguration = {
      ...(rule?.configuration_json ?? {}),
      cfop: values.cfop,
      icms_origin: values.icmsOrigin,
      icms_tax_treatment_confirmed: values.taxTreatmentConfirmed,
    };
    if (values.itemSelectionOnly) configuration.item_selection_only = true;
    else delete configuration.item_selection_only;
    if (values.benefitCode.trim()) configuration.icms_benefit_code = values.benefitCode.trim();
    else delete configuration.icms_benefit_code;
    if (values.prArt459) configuration.icms_pr_art459 = true;
    else delete configuration.icms_pr_art459;
    if (values.taxRegime === "1") {
      delete configuration.icms_cst;
      configuration.icms_csosn = values.icmsCode;
    } else {
      delete configuration.icms_csosn;
      configuration.icms_cst = values.icmsCode;
    }
    const ownRate = ["00", "10", "20", "51", "70", "90", "900"].includes(values.icmsCode);
    const ownReduction = ["20", "51", "70", "900"].includes(values.icmsCode);
    const usesSt = ["10", "30", "70"].includes(values.icmsCode);
    const retainedSt = values.icmsCode === "60";
    const rate = optionalRate(values.icmsRate);
    const reduction = optionalRate(values.baseReductionRate);
    const deferment = optionalRate(values.defermentRate);

    if (ownRate && rate) configuration.icms_rate = rate;
    else delete configuration.icms_rate;
    if (values.icmsCode === "90" && values.grossUpRate.trim()) configuration.icms_gross_up_rate = optionalRate(values.grossUpRate);
    else delete configuration.icms_gross_up_rate;
    if (ownReduction && reduction) configuration.icms_base_reduction_rate = reduction;
    else delete configuration.icms_base_reduction_rate;
    if (values.icmsCode === "51" && deferment) configuration.icms_deferment_rate = deferment;
    else delete configuration.icms_deferment_rate;
    if (usesSt) {
      configuration.icms_st_base_method = values.stBaseMethod;
      configuration.icms_st_rate = optionalRate(values.stRate);
      if (values.stBaseMethod === "4") configuration.icms_st_mva_rate = optionalRate(values.stMvaRate);
      else delete configuration.icms_st_mva_rate;
      if (values.stBaseReductionRate.trim()) configuration.icms_st_base_reduction_rate = optionalRate(values.stBaseReductionRate);
      else delete configuration.icms_st_base_reduction_rate;
    } else {
      delete configuration.icms_st_base_method;
      delete configuration.icms_st_rate;
      delete configuration.icms_st_mva_rate;
      delete configuration.icms_st_base_reduction_rate;
    }
    if (retainedSt) {
      configuration.icms_st_retained_base = optionalRate(values.retainedStBase);
      configuration.icms_st_retained_rate = optionalRate(values.retainedStRate);
      configuration.icms_st_retained_value = optionalRate(values.retainedStValue);
    } else {
      delete configuration.icms_st_retained_base;
      delete configuration.icms_st_retained_rate;
      delete configuration.icms_st_retained_value;
    }

    const payload: ClientImportTaxRulePayload = {
      name: values.name.trim(),
      issuer_state: values.issuerState,
      import_purpose: values.importPurpose,
      import_modality: values.importModality || null,
      tax_regime: values.taxRegime || null,
      ncm_scope_type: values.ncmScopeType,
      ncm_patterns:
        values.ncmScopeType === "all" ? [] : patternsFrom(values.ncmPatterns),
      priority: Number(values.priority),
      configuration_json: configuration,
      active: values.active,
      effective_from: values.effectiveFrom || null,
      effective_until: values.effectiveUntil || null,
    };

    setSaving(true);
    setError(null);
    try {
      if (rule) {
        await updateClientImportTaxRule(client.id, rule.id, payload);
        await onSaved("Regra de ICMS atualizada. A nova revisão já está disponível para os próximos itens.");
      } else {
        await createClientImportTaxRule(client.id, payload);
        await onSaved(!values.active ? "Regra de ICMS criada como inativa."
          : values.itemSelectionOnly ? "Regra de ICMS criada para seleção por item na etapa 4."
          : "Regra de ICMS criada e incluída na resolução automática.");
      }
    } catch (submitError) {
      setError(apiErrorMessage(submitError));
    } finally {
      setSaving(false);
    }
  }

  const ownRate = ["00", "10", "20", "51", "70", "90", "900"].includes(values.icmsCode);
  const ownReduction = ["20", "51", "70", "900"].includes(values.icmsCode);
  const usesSt = ["10", "30", "70"].includes(values.icmsCode);
  const retainedSt = values.icmsCode === "60";

  return (
    <section className={embedded ? "" : "surface-card overflow-hidden"}>
      {!embedded ? <div className="border-b border-border p-6 sm:p-8">
        <p className="eyebrow">{rule ? `Revisão ${rule.revision}` : "Nova regra"}</p>
        <h2 className="mt-3 text-2xl font-semibold">
          {rule ? "Editar regra de ICMS" : "Configurar regra de ICMS"}
        </h2>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">
          Uma alteração fiscal gera nova revisão. Itens já classificados mantêm o snapshot anterior e ficam sinalizados para reconferência.
        </p>
      </div> : null}

      <form onSubmit={handleSubmit} className={embedded ? "space-y-8 py-7" : "space-y-8 p-6 sm:p-8"}>
        <fieldset className="grid gap-5 md:grid-cols-2 xl:grid-cols-4" disabled={saving}>
          <legend className="mb-5 w-full border-b border-border pb-3 text-base font-semibold md:col-span-2 xl:col-span-4">
            Aplicação da regra
          </legend>
          <label className="grid gap-2 text-sm font-semibold md:col-span-2">
            Nome da regra *
            <input
              className="field-input"
              value={values.name}
              onChange={(event) => setValue("name", event.target.value)}
              placeholder="Ex.: Revenda PR — autopeças capítulo 84"
              maxLength={120}
              required
            />
          </label>
          <label className="grid gap-2 text-sm font-semibold">
            UF emitente *
            <select className="field-input" value={values.issuerState} onChange={(event) => setValue("issuerState", event.target.value)} required>
              <option value="">Selecione</option>
              {states.map((state) => <option key={state} value={state}>{state}</option>)}
            </select>
          </label>
          <label className="grid gap-2 text-sm font-semibold">
            Prioridade *
            <input className="field-input" type="number" min="0" max="1000000" step="1" value={values.priority} onChange={(event) => setValue("priority", event.target.value)} required />
            <span className="text-xs font-normal text-muted-foreground">Usada após a especificidade do NCM; maior número vence.</span>
          </label>
          <label className="grid gap-2 text-sm font-semibold">
            Finalidade *
            <select className="field-input" value={values.importPurpose} onChange={(event) => setValue("importPurpose", event.target.value as ImportPurpose)}>
              {Object.entries(purposeLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label className="grid gap-2 text-sm font-semibold">
            Modalidade
            <select className="field-input" value={values.importModality} onChange={(event) => setValue("importModality", event.target.value as "" | ImportModality)}>
              <option value="">Todas as modalidades</option>
              {Object.entries(modalityLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label className="grid gap-2 text-sm font-semibold">
            Regime tributário
            <select className="field-input" value={values.taxRegime} onChange={(event) => setValue("taxRegime", event.target.value as "" | TaxRegime)}>
              <option value="">Regimes com CST (CRT 2 e 3)</option>
              {Object.entries(regimeLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label className="grid gap-2 text-sm font-semibold">
            Escopo de NCM *
            <select className="field-input" value={values.ncmScopeType} onChange={(event) => setValue("ncmScopeType", event.target.value as NcmScopeType)}>
              {Object.entries(scopeLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          {values.ncmScopeType !== "all" ? (
            <label className="grid gap-2 text-sm font-semibold md:col-span-2 xl:col-span-4">
              {values.ncmScopeType === "exact" ? "NCMs completos *" : "Capítulos ou posições *"}
              <textarea
                className="min-h-24 rounded-xl border border-input bg-background px-4 py-3 text-sm outline-none ring-primary/20 focus:ring-4"
                value={values.ncmPatterns}
                onChange={(event) => setValue("ncmPatterns", event.target.value)}
                placeholder={values.ncmScopeType === "exact" ? "84212300\n87087090" : "84\n8708"}
              />
              <span className="text-xs font-normal text-muted-foreground">Informe um código por linha ou separe por vírgula.</span>
            </label>
          ) : null}
          <label className="grid gap-2 text-sm font-semibold">
            Vigente a partir de
            <input className="field-input" type="date" value={values.effectiveFrom} onChange={(event) => setValue("effectiveFrom", event.target.value)} />
          </label>
          <label className="grid gap-2 text-sm font-semibold">
            Vigente até
            <input className="field-input" type="date" value={values.effectiveUntil} onChange={(event) => setValue("effectiveUntil", event.target.value)} />
          </label>
          <label className="flex min-h-12 items-center gap-3 self-end rounded-xl border border-border px-4 text-sm font-semibold">
            <input type="checkbox" checked={values.active} onChange={(event) => setValue("active", event.target.checked)} className="size-4 accent-primary" />
            Regra ativa
          </label>
          {supportsItemSelection ? (
            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border px-4 py-3 text-sm md:col-span-2 xl:col-span-4">
              <input type="checkbox" checked={values.itemSelectionOnly}
                onChange={(event) => setValue("itemSelectionOnly", event.target.checked)}
                className="mt-0.5 size-4 shrink-0 accent-primary" />
              <span>
                <span className="font-semibold">Somente por item</span>
                <span className="mt-1 block text-xs text-muted-foreground">
                  Quando ativa, esta regra só será usada nos itens em que você a escolher na etapa 4.
                  Use para exceções entre produtos da mesma NCM.
                </span>
              </span>
            </label>
          ) : null}
        </fieldset>

        <fieldset className="grid gap-5 md:grid-cols-2 xl:grid-cols-4" disabled={saving}>
          <legend className="mb-5 w-full border-b border-border pb-3 text-base font-semibold md:col-span-2 xl:col-span-4">
            Cálculo do ICMS
          </legend>
          <label className="grid gap-2 text-sm font-semibold">
            CFOP *
            <input className="field-input font-mono" inputMode="numeric" value={values.cfop} onChange={(event) => setValue("cfop", digits(event.target.value, 4))} required />
          </label>
          <label className="grid gap-2 text-sm font-semibold xl:col-span-2">
            Origem da mercadoria *
            <select className="field-input" value={values.icmsOrigin} onChange={(event) => setValue("icmsOrigin", event.target.value)}>
              {Object.entries(originLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label className="grid gap-2 text-sm font-semibold">
            {values.taxRegime === "1" ? "CSOSN" : "CST do ICMS"} *
            <select className="field-input" value={values.icmsCode} onChange={(event) => setValue("icmsCode", event.target.value)}>
              {values.taxRegime === "1" && <option value="">Selecione o CSOSN</option>}
              {Object.entries(values.taxRegime === "1" ? csosnLabels : icmsCstLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          {acceptsArt459(values) && (
            <div className="grid gap-2 rounded-2xl border border-border bg-muted/40 p-4 md:col-span-2 xl:col-span-4">
              <label className="flex cursor-pointer items-center gap-3 text-sm font-semibold">
                <input type="checkbox" checked={values.prArt459} onChange={(event) => setValue("prArt459", event.target.checked)} className="size-4 accent-primary" />
                Diferimento parcial · Art. 459 do RICMS/PR
              </label>
              <p className="text-xs leading-5 text-muted-foreground">
                Importação própria para revenda · CFOP 3102 · NCM específico. Informe apenas a alíquota nominal.
                A Click aplica automaticamente a carga de 6% e calcula o valor diferido.
              </p>
            </div>
          )}
          <div className={values.prArt459 ? "grid gap-5 sm:grid-cols-3 md:col-span-2 xl:col-span-4" : "contents"}>
            <label className="grid content-start gap-2 text-sm font-semibold">
              Benefício fiscal (cBenef)
              <input className="field-input font-mono read-only:bg-muted" value={values.benefitCode}
                readOnly={values.prArt459} maxLength={10} autoComplete="off" placeholder="Código da UF"
                onChange={(e) => setValue("benefitCode", e.target.value.toUpperCase().trimStart())} />
              {!values.prArt459 && (
                <span className="text-xs font-normal text-muted-foreground">
                  Informe apenas se previsto na tabela da UF para este CST.
                </span>
              )}
            </label>
            {ownRate && (
              <label className="grid content-start gap-2 text-sm font-semibold">
                {values.icmsCode === "90" ? "Alíquota de destaque" : "Alíquota nominal"} (%) {values.prArt459 || ["00", "10", "20", "70", "90", "900"].includes(values.icmsCode) ? "*" : ""}
                <input
                  className="field-input"
                  inputMode="decimal"
                  required={values.prArt459}
                  value={values.icmsRate}
                  onChange={({ target }) => setValue("icmsRate", values.prArt459 ? target.value.replace(/\s*%\s*$/, "") : target.value)}
                  placeholder={values.prArt459 ? "Ex.: 19,5" : "12,00"}
                />
              </label>
            )}
            {values.prArt459 && (
              <label className="grid content-start gap-2 text-sm font-semibold">
                Carga efetiva
                <span className="relative">
                  <input className="field-input bg-sage-soft pr-28 font-semibold text-sage-strong" value="6%" readOnly />
                  <span className="pointer-events-none absolute inset-y-0 right-4 flex items-center gap-1 text-xs text-sage-strong">
                    <LockKeyhole size={13} aria-hidden /> Automática
                  </span>
                </span>
              </label>
            )}
          </div>
          {values.icmsCode === "90" && (
            <label className="grid gap-2 text-sm font-semibold">
              Alíquota para compor a base por dentro (%) {zeroHighlight(values) && "*"}
              <input className="field-input" inputMode="decimal" value={values.grossUpRate} onChange={e => setValue("grossUpRate", e.target.value)} placeholder="Usar a alíquota destacada" />
              <span className="text-xs font-normal text-muted-foreground">
                {zeroHighlight(values)
                  ? "O ICMS será destacado a 0%. A base será calculada com esta alíquota. Confirme os dois percentuais e o cBenef com o fiscal."
                  : "Opcional. Preencha somente se o responsável fiscal indicar uma alíquota diferente para compor a base."}
              </span>
            </label>
          )}
          {ownReduction && !values.prArt459 ? (
            <label className="grid gap-2 text-sm font-semibold">
              Redução da base (%) {["20", "70"].includes(values.icmsCode) ? "*" : ""}
              <input className="field-input" inputMode="decimal" value={values.baseReductionRate} onChange={(event) => setValue("baseReductionRate", event.target.value)} placeholder="0,00" />
            </label>
          ) : null}
          {values.icmsCode === "51" && !values.prArt459 ? (
            <label className="grid gap-2 text-sm font-semibold">
              Diferimento (%)
              <input className="field-input" inputMode="decimal" value={values.defermentRate} onChange={(event) => setValue("defermentRate", event.target.value)} placeholder="0,00" />
            </label>
          ) : null}
          {usesSt ? (
            <div className="grid gap-5 rounded-2xl border border-border bg-muted/25 p-5 md:col-span-2 md:grid-cols-2 xl:col-span-4 xl:grid-cols-4">
              <div className="md:col-span-2 xl:col-span-4"><h3 className="font-semibold">Substituição tributária</h3><p className="mt-1 text-xs leading-5 text-muted-foreground">Parâmetros aplicados à base e ao cálculo do ICMS-ST deste CST.</p></div>
              <label className="grid gap-2 text-sm font-semibold">
                Modalidade da base ST *
                <select className="field-input" value={values.stBaseMethod} onChange={(event) => setValue("stBaseMethod", event.target.value as "4" | "6")}>
                  <option value="4">4 — Margem de valor agregado (MVA)</option>
                  <option value="6">6 — Valor da operação</option>
                </select>
              </label>
              {values.stBaseMethod === "4" ? (
                <label className="grid gap-2 text-sm font-semibold">MVA (%) *<input className="field-input" inputMode="decimal" value={values.stMvaRate} onChange={(event) => setValue("stMvaRate", event.target.value)} placeholder="40,00" /></label>
              ) : null}
              <label className="grid gap-2 text-sm font-semibold">Redução da base ST (%)<input className="field-input" inputMode="decimal" value={values.stBaseReductionRate} onChange={(event) => setValue("stBaseReductionRate", event.target.value)} placeholder="0,00" /></label>
              <label className="grid gap-2 text-sm font-semibold">Alíquota ICMS-ST (%) *<input className="field-input" inputMode="decimal" value={values.stRate} onChange={(event) => setValue("stRate", event.target.value)} placeholder="18,00" /></label>
            </div>
          ) : null}
          {retainedSt ? (
            <div className="grid gap-5 rounded-2xl border border-border bg-muted/25 p-5 md:col-span-2 md:grid-cols-3 xl:col-span-4">
              <div className="md:col-span-3"><h3 className="font-semibold">ICMS-ST retido anteriormente</h3><p className="mt-1 text-xs leading-5 text-muted-foreground">Informe os valores constantes no documento fiscal anterior.</p></div>
              <label className="grid gap-2 text-sm font-semibold">Base retida (R$) *<input className="field-input" inputMode="decimal" value={values.retainedStBase} onChange={(event) => setValue("retainedStBase", event.target.value)} placeholder="0,00" /></label>
              <label className="grid gap-2 text-sm font-semibold">Alíquota retida (%) *<input className="field-input" inputMode="decimal" value={values.retainedStRate} onChange={(event) => setValue("retainedStRate", event.target.value)} placeholder="18,00" /></label>
              <label className="grid gap-2 text-sm font-semibold">Valor retido (R$) *<input className="field-input" inputMode="decimal" value={values.retainedStValue} onChange={(event) => setValue("retainedStValue", event.target.value)} placeholder="0,00" /></label>
            </div>
          ) : null}
          <label className={`flex min-h-12 items-center gap-3 rounded-xl border border-border px-4 text-sm font-semibold ${values.prArt459 ? "md:col-span-2" : "self-end"}`}>
            <input type="checkbox" checked={values.taxTreatmentConfirmed} onChange={(event) => setValue("taxTreatmentConfirmed", event.target.checked)} className="size-4 accent-primary" />
            Tratamento fiscal conferido
          </label>
          <p className={`rounded-xl bg-muted/60 p-4 text-xs leading-5 text-muted-foreground md:col-span-2 ${values.prArt459 ? "" : "xl:col-span-4"}`}>
            {values.prArt459
              ? "Para simular, deixe desmarcado. Antes de assinar, confirme a regra com o fiscal e reclassifique os itens."
              : values.taxRegime === "1"
              ? "Confirme o CSOSN e os valores com o responsável fiscal. Sem essa conferência, a assinatura fica bloqueada."
              : "Marque a conferência depois de revisar o CST, a base e a alíquota."}
          </p>
        </fieldset>

        {error ? <p className="text-sm text-destructive" role="alert">{error}</p> : null}
        <div className={embedded ? "sticky bottom-0 flex flex-wrap justify-end gap-3 border-t border-border bg-background py-5" : "flex flex-wrap justify-end gap-3"}>
          <button type="button" className="button button-ghost" onClick={onCancel} disabled={saving}>Cancelar</button>
          <button type="submit" className="button button-primary" disabled={saving}>
            {saving ? <><LoaderCircle className="animate-spin" size={16} /> Salvando...</> : <><Save size={16} /> {rule ? "Salvar nova revisão" : "Criar regra"}</>}
          </button>
        </div>
      </form>
    </section>
  );
}

function RuleCard({
  rule,
  busy,
  onEdit,
  onToggle,
}: {
  rule: ClientImportTaxRuleDiagnostic;
  busy: boolean;
  onEdit: () => void;
  onToggle: () => void;
}) {
  const configuration = rule.configuration_json;
  return (
    <article className={`rounded-2xl border p-5 sm:p-6 ${rule.active ? "border-border" : "border-border bg-muted/25 opacity-75"}`}>
      <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-semibold">{rule.name}</h3>
            <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${rule.active ? "bg-sage-soft text-sage-strong" : "bg-muted text-muted-foreground"}`}>
              {rule.active ? "Ativa" : "Inativa"}
            </span>
            <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-semibold text-muted-foreground">Revisão {rule.revision}</span>
            {rule.has_conflicts ? <span className="rounded-full bg-destructive/10 px-2.5 py-1 text-xs font-semibold text-destructive">Conflito</span> : null}
          </div>
          <div className="mt-4 flex flex-wrap gap-2 text-xs font-medium text-muted-foreground">
            <span className="rounded-full border border-border px-3 py-1.5">{rule.issuer_state}</span>
            <span className="rounded-full border border-border px-3 py-1.5">{purposeLabels[rule.import_purpose]}</span>
            <span className="rounded-full border border-border px-3 py-1.5">{rule.import_modality ? modalityLabels[rule.import_modality] : "Todas as modalidades"}</span>
            <span className="rounded-full border border-border px-3 py-1.5">{rule.tax_regime ? regimeLabels[rule.tax_regime] : "Regimes com CST (CRT 2 e 3)"}</span>
            <span className="rounded-full border border-border px-3 py-1.5">
              {configuration.item_selection_only ? "Somente por item" : `Prioridade ${rule.priority}`}
            </span>
          </div>
          <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2 xl:grid-cols-5">
            <div><dt className="text-xs text-muted-foreground">Escopo de NCM</dt><dd className="mt-1 font-medium">{scopeDescription(rule)}</dd></div>
            <div><dt className="text-xs text-muted-foreground">CFOP</dt><dd className="mt-1 font-mono font-medium">{configuration.cfop}</dd></div>
            <div><dt className="text-xs text-muted-foreground">ICMS</dt><dd className="mt-1 font-medium">{rule.tax_regime === "1" && !configuration.icms_csosn ? "Revisar CSOSN" : icmsDescription(configuration)}</dd></div>
            <div><dt className="text-xs text-muted-foreground">Vigência</dt><dd className="mt-1 font-medium">{formatDate(rule.effective_from) ?? "imediata"} — {formatDate(rule.effective_until) ?? "sem término"}</dd></div>
            <div><dt className="text-xs text-muted-foreground">Conferência fiscal</dt><dd className="mt-1 font-medium">{configuration.icms_tax_treatment_confirmed && (rule.tax_regime !== "1" || configuration.icms_csosn) ? "Confirmada" : "Pendente"}</dd></div>
          </dl>
          {rule.has_conflicts ? (
            <p className="mt-4 flex items-start gap-2 text-sm text-destructive"><AlertTriangle className="mt-0.5 shrink-0" size={16} />Esta regra possui o mesmo nível de precedência de outra regra ativa. Use o simulador e ajuste a prioridade.</p>
          ) : null}
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <button type="button" className="button button-secondary" onClick={onEdit} disabled={busy}><Pencil size={16} /> Editar</button>
          <button type="button" className="button button-ghost" onClick={onToggle} disabled={busy}>
            {busy ? <LoaderCircle className="animate-spin" size={16} /> : rule.active ? <CircleOff size={16} /> : <ShieldCheck size={16} />}
            {rule.active ? "Inativar" : "Reativar"}
          </button>
        </div>
      </div>
    </article>
  );
}

function TaxRuleSimulator({
  clientId,
  profile,
}: {
  clientId: string;
  profile: ClientFiscalProfile | null;
}) {
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState<ImportTaxRuleSimulationPayload>({
    issuer_state: profile?.state ?? "",
    tax_regime: profile?.tax_regime ?? "3",
    import_purpose: "resale",
    import_modality: null,
    ncm: "",
    reference_date: new Date().toISOString().slice(0, 10),
  });
  const [result, setResult] = useState<ImportTaxRuleSimulation | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!states.includes(values.issuer_state)) {
      setError("Selecione a UF emitente para executar a simulação.");
      return;
    }
    if (digits(values.ncm, 8).length !== 8) {
      setError("Informe um NCM completo com 8 dígitos.");
      return;
    }
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      setResult(await simulateClientImportTaxRule(clientId, { ...values, ncm: digits(values.ncm, 8) }));
    } catch (simulationError) {
      setError(apiErrorMessage(simulationError));
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="surface-card overflow-hidden">
      <button type="button" className="flex w-full items-center justify-between gap-4 p-6 text-left sm:p-8" onClick={() => setOpen((current) => !current)} aria-expanded={open}>
        <span className="flex items-start gap-4">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-sage-soft text-sage-strong"><Beaker size={21} /></span>
          <span><span className="block text-lg font-semibold">Simular resolução</span><span className="mt-1 block text-sm text-muted-foreground">Confira qual regra será aplicada a um NCM antes de importar a DUIMP.</span></span>
        </span>
        {open ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
      </button>
      {open ? (
        <div className="border-t border-border p-6 sm:p-8">
          <form onSubmit={handleSubmit} className="grid gap-5 md:grid-cols-2 xl:grid-cols-6">
            <label className="grid gap-2 text-sm font-semibold"><span>NCM *</span><input className="field-input font-mono" inputMode="numeric" value={values.ncm} onChange={(event) => setValues((current) => ({ ...current, ncm: digits(event.target.value, 8) }))} placeholder="84212300" required /></label>
            <label className="grid gap-2 text-sm font-semibold"><span>UF emitente *</span><select className="field-input" value={values.issuer_state} onChange={(event) => setValues((current) => ({ ...current, issuer_state: event.target.value }))} required><option value="">Selecione</option>{states.map((state) => <option key={state} value={state}>{state}</option>)}</select></label>
            <label className="grid gap-2 text-sm font-semibold"><span>Finalidade *</span><select className="field-input" value={values.import_purpose} onChange={(event) => setValues((current) => ({ ...current, import_purpose: event.target.value as ImportPurpose }))}>{Object.entries(purposeLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
            <label className="grid gap-2 text-sm font-semibold"><span>Modalidade</span><select className="field-input" value={values.import_modality ?? ""} onChange={(event) => setValues((current) => ({ ...current, import_modality: (event.target.value || null) as ImportModality | null }))}><option value="">Não informada</option>{Object.entries(modalityLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
            <label className="grid gap-2 text-sm font-semibold"><span>Regime *</span><select className="field-input" value={values.tax_regime} onChange={(event) => setValues((current) => ({ ...current, tax_regime: event.target.value as TaxRegime }))}>{Object.entries(regimeLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
            <label className="grid gap-2 text-sm font-semibold"><span>Data de referência</span><input className="field-input" type="date" value={values.reference_date ?? ""} onChange={(event) => setValues((current) => ({ ...current, reference_date: event.target.value || null }))} /></label>
            <div className="flex items-center justify-end gap-3 md:col-span-2 xl:col-span-6">
              <button type="submit" className="button button-primary" disabled={loading}>{loading ? <><LoaderCircle className="animate-spin" size={16} /> Simulando...</> : <><Sparkles size={16} /> Executar simulação</>}</button>
            </div>
          </form>
          {error ? <p className="mt-5 text-sm text-destructive" role="alert">{error}</p> : null}
          {result ? (
            <div className="mt-6 rounded-2xl border border-border bg-muted/25 p-5">
              {result.selected_rule ? (
                <div className="flex items-start gap-3"><CheckCircle2 className="mt-0.5 shrink-0 text-sage-strong" size={20} /><div><p className="font-semibold">Regra selecionada: {result.selected_rule.name}</p><p className="mt-1 text-sm text-muted-foreground">Correspondência: {result.selection.matched_ncm_pattern || "regra geral"}. A especificidade do NCM é avaliada antes da prioridade numérica.</p></div></div>
              ) : (
                <div className="flex items-start gap-3"><AlertTriangle className="mt-0.5 shrink-0 text-destructive" size={20} /><div><p className="font-semibold">Nenhuma regra aplicável.</p><p className="mt-1 text-sm text-muted-foreground">O item ficará pendente de classificação fiscal até existir uma regra compatível.</p></div></div>
              )}
              {result.candidates.length ? (
                <div className="mt-5 overflow-x-auto"><table className="w-full min-w-[620px] text-left text-sm"><thead className="text-xs uppercase tracking-wide text-muted-foreground"><tr><th className="pb-3 font-semibold">Regra</th><th className="pb-3 font-semibold">NCM correspondente</th><th className="pb-3 font-semibold">Resultado</th></tr></thead><tbody className="divide-y divide-border">{result.candidates.map((candidate) => <tr key={candidate.rule.id}><td className="py-3 pr-4 font-medium">{candidate.rule.name}</td><td className="py-3 pr-4 font-mono text-xs">{candidate.matched_ncm_pattern || (candidate.mismatch_reasons.includes("ncm_pattern") ? "—" : "regra geral")}</td><td className={`py-3 ${candidate.selected ? "font-semibold text-sage-strong" : "text-muted-foreground"}`}>{candidate.selected ? "Selecionada" : candidate.mismatch_reasons.map((reason) => mismatchLabels[reason] ?? reason).join(", ") || "Menor precedência"}</td></tr>)}</tbody></table></div>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

export function ClientTaxRules({ client }: { client: ClientRecord }) {
  const diagnosticsUrl = routes.bff.client.importTaxRuleDiagnostics(client.id);
  const { data, error, isLoading, mutate } = useSWR<ClientImportTaxRuleDiagnostics>(diagnosticsUrl, bffFetcher);
  const { data: profile } = useSWR<ClientFiscalProfile | null>(
    routes.bff.client.fiscalProfile(client.id),
    () => getClientFiscalProfile(client.id),
  );
  const [editing, setEditing] = useState<ClientImportTaxRule | null | undefined>(undefined);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function saved(message: string) {
    setEditing(undefined);
    setNotice(message);
    setActionError(null);
    await mutate();
  }

  async function toggleRule(rule: ClientImportTaxRuleDiagnostic) {
    if (rule.active && !window.confirm(`Inativar a regra “${rule.name}”? Ela deixará de ser considerada nos próximos itens.`)) return;
    setBusyId(rule.id);
    setActionError(null);
    setNotice(null);
    try {
      if (rule.active) {
        await deactivateClientImportTaxRule(client.id, rule.id);
        setNotice("Regra inativada. Os snapshots já aplicados foram preservados.");
      } else {
        await updateClientImportTaxRule(client.id, rule.id, { active: true });
        setNotice("Regra reativada e disponível para novas resoluções.");
      }
      await mutate();
    } catch (toggleError) {
      setActionError(apiErrorMessage(toggleError));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="mt-8 space-y-6">
      <section className="surface-card overflow-hidden">
          <div className="flex flex-col gap-5 border-b border-border p-6 sm:flex-row sm:items-start sm:justify-between sm:p-8">
            <div><p className="eyebrow">Automação tributária</p><h2 className="mt-3 text-2xl font-semibold">Regras de ICMS por item da DUIMP</h2><p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">Defina regras gerais, por capítulo/posição ou por NCM completo. Na classificação, o sistema escolhe primeiro o escopo mais específico e depois a maior prioridade.</p></div>
            <button type="button" className="button button-primary shrink-0" onClick={() => { setEditing(null); setNotice(null); setActionError(null); }}><Plus size={16} /> Nova regra</button>
          </div>

          {data ? (
            <div className="grid gap-px border-b border-border bg-border sm:grid-cols-4">
              {[
                ["Total", data.summary.total],
                ["Ativas", data.summary.active],
                ["Inativas", data.summary.inactive],
                ["Conflitos", data.summary.conflict_count],
              ].map(([label, value]) => <div key={String(label)} className="bg-card px-6 py-5"><p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</p><p className="mt-2 text-2xl font-semibold">{value}</p></div>)}
            </div>
          ) : null}

          {notice ? <p className="mx-6 mt-6 flex items-start gap-2 rounded-xl bg-sage-soft p-4 text-sm text-sage-strong" role="status"><CheckCircle2 className="mt-0.5 shrink-0" size={16} />{notice}</p> : null}
          {actionError ? <p className="mx-6 mt-6 text-sm text-destructive" role="alert">{actionError}</p> : null}

          {error ? (
            <div className="p-10 text-center"><p className="text-sm text-destructive">{bffErrorMessage(error)}</p><button type="button" className="button button-secondary mt-4" onClick={() => mutate()}><RefreshCw size={16} /> Tentar novamente</button></div>
          ) : isLoading ? (
            <div className="space-y-3 p-6" aria-label="Carregando regras tributárias">{[0, 1, 2].map((item) => <div key={item} className="h-36 animate-pulse rounded-xl bg-muted" />)}</div>
          ) : data?.items.length ? (
            <div className="space-y-4 p-6 sm:p-8">{data.items.map((rule) => <RuleCard key={rule.id} rule={rule} busy={busyId === rule.id} onEdit={() => { setEditing(rule); setNotice(null); setActionError(null); }} onToggle={() => toggleRule(rule)} />)}</div>
          ) : (
            <div className="p-12 text-center"><Scale className="mx-auto text-sage-strong" size={32} /><p className="mt-4 font-medium">Nenhuma regra de ICMS cadastrada.</p><p className="mt-1 text-sm text-muted-foreground">Comece por uma regra geral e depois crie exceções para capítulos ou NCMs específicos.</p><button type="button" className="button button-primary mt-5" onClick={() => setEditing(null)}><Plus size={16} /> Criar primeira regra</button></div>
          )}
      </section>

      <TaxRuleSimulator key={`${profile?.state ?? ""}-${profile?.tax_regime ?? ""}`} clientId={client.id} profile={profile ?? null} />
      <Sheet
        open={editing !== undefined}
        onOpenChange={(open) => { if (!open) setEditing(undefined); }}
        title={editing ? `Editar regra · revisão ${editing.revision}` : "Nova regra de ICMS"}
        description="A alteração gera uma nova revisão; itens já classificados preservam o snapshot anterior."
      >
        {editing !== undefined ? (
          <RuleForm
            supportsItemSelection={data?.supports_item_selection_only === true}
            key={editing?.id ?? "new"}
            client={client}
            profile={profile ?? null}
            rule={editing}
            embedded
            onCancel={() => setEditing(undefined)}
            onSaved={saved}
          />
        ) : null}
      </Sheet>
    </div>
  );
}
