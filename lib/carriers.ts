import { formatCnpj } from "@/lib/client-display";

export type Carrier = {
  id: string;
  legal_name: string;
  trade_name: string | null;
  tax_id: string;
  state_registration: string | null;
  street: string;
  number: string;
  complement: string | null;
  district: string;
  zip_code: string;
  municipality_code: string;
  municipality_name: string;
  state: string;
  email: string | null;
  phone: string | null;
  active: boolean;
};

export type TransportFields = {
  carrierTaxId: string;
  carrierName: string;
  carrierStateRegistration: string;
  carrierAddress: string;
  carrierCity: string;
  carrierState: string;
};

export function formatTaxId(value: string) {
  return value.length === 11 ? value.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, "$1.$2.$3-$4") : formatCnpj(value);
}

export function carrierFields(row: Carrier): TransportFields {
  return {
    carrierTaxId: row.tax_id,
    carrierName: row.legal_name,
    carrierStateRegistration: row.state_registration ?? "",
    carrierAddress: [row.street, row.number, row.complement, row.district].filter(Boolean).join(", "),
    carrierCity: row.municipality_name,
    carrierState: row.state,
  };
}
