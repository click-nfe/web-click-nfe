import type { ImportPurpose } from "./api/client-import-tax-rule";
import type {
  NfeItemClassification,
  NfeItemClassificationState,
  NfeItemRuleOption,
  SaveNfeItemClassificationsPayload,
} from "./api/import-process";

export type ItemChoice = {
  purpose: ImportPurpose | "";
  rule: { id: string; revision: number | null } | null;
};

export function initialChoices(items: NfeItemClassification[]): Record<string, ItemChoice> {
  return Object.fromEntries(items.map((item) => {
    const current = item.tax_rule;
    return [item.duimp_item_number, {
      purpose: item.import_purpose ?? "",
      rule: current?.explicit_rule ? { id: current.id, revision: current.applied_revision } : null,
    }];
  }));
}

export function applyPurpose(choices: Record<string, ItemChoice>, purpose: ImportPurpose) {
  // Changing purpose must not clear an exception or substitute a different rule.
  return Object.fromEntries(Object.entries(choices).map(([key, choice]) => [key, { ...choice, purpose }]));
}

export function ruleOptions(
  state: NfeItemClassificationState, item: NfeItemClassification, choice: ItemChoice,
) {
  const ncm = (item.ncm ?? "").replace(/\D/g, "");
  const options = (state.rule_options_by_ncm?.[ncm] ?? [])
    .filter((rule) => rule.import_purpose === choice.purpose);
  const selected = options.find((rule) =>
    rule.id === choice.rule?.id && rule.revision === choice.rule.revision);
  return { options, selected, needsReview: Boolean(choice.rule && !selected) };
}

export function ruleLabel(rule: NfeItemRuleOption) {
  const rate = (value: string | number) => String(value).replace(".", ",") + "%";
  return [
    rule.name,
    rule.icms_csosn ? "CSOSN " + rule.icms_csosn : "CST " + rule.icms_cst,
    "CFOP " + rule.cfop,
    rule.icms_gross_up_rate != null && "Base " + rate(rule.icms_gross_up_rate),
    rule.icms_rate != null && "Alíquota " + rate(rule.icms_rate),
    rule.icms_benefit_code && "cBenef " + rule.icms_benefit_code,
    rule.item_selection_only && "Somente por item",
    "Rev. " + rule.revision,
  ].filter(Boolean).join(" · ");
}

export function classificationPayload(
  state: NfeItemClassificationState, choices: Record<string, ItemChoice>,
): SaveNfeItemClassificationsPayload {
  const items = state.items.map((item) => {
    const number = item.duimp_item_number;
    const choice = choices[number];
    if (!choice?.purpose) throw new Error(`Item ${number}: defina a finalidade.`);
    const { selected, needsReview } = ruleOptions(state, item, choice);
    if (needsReview) {
      throw new Error(`Item ${number}: confira a regra ou escolha a resolução automática.`);
    }
    return {
      duimp_item_number: number,
      import_purpose: choice.purpose,
      ...(selected ? { tax_rule_id: selected.id, tax_rule_revision: selected.revision }
        : item.tax_rule?.explicit_rule ? { tax_rule_id: null } : {}),
    };
  });
  return { duimp_snapshot_id: state.snapshot_id, items };
}
