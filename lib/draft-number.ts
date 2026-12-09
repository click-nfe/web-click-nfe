import type { NfeNumberSequence } from "./api/nfe-number-sequence";

export function nextDraftNumber(sequences: NfeNumberSequence[], series: string) {
  if (!/^[0-9]{1,3}$/.test(series)) return null;
  const matches = sequences.filter(s => s.environment === "production" && s.model === "55"
    && /^[0-9]{1,3}$/.test(s.series) && Number(s.series) === Number(series));
  if (matches.length !== 1 || matches[0].status !== "active") return null;
  const s = matches[0];
  const next = Math.max(s.initial_number, 1 + Math.max(s.current_number, s.last_reserved_number ?? 0));
  return next <= s.max_number ? next : null;
}
