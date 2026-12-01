import axios from "axios";

/** Cliente same-origin usado pelo navegador; os cookies HttpOnly seguem seguros. */
export const bffClient = axios.create({
  timeout: 55_000,
  headers: { Accept: "application/json" },
  transitional: { clarifyTimeoutError: true },
});

export async function bffFetcher<T>(url: string): Promise<T> {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const response = await bffClient.get<T>(url);
      return response.data;
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 401 && typeof window !== "undefined") {
        const next = `${window.location.pathname}${window.location.search}`;
        // A renovação precisa carregar o Route Handler como um novo documento.
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        window.location.href = `/api/auth/refresh?next=${encodeURIComponent(next)}`;
        return new Promise<T>(() => undefined);
      }
      const temporary = axios.isAxiosError(error) && (
        ["ETIMEDOUT", "ECONNABORTED", "ERR_NETWORK"].includes(error.code ?? "") ||
        [502, 503, 504].includes(error.response?.status ?? 0)
      );
      if (attempt === 0 && temporary) {
        await new Promise((resolve) => setTimeout(resolve, 600));
        continue;
      }
      throw error;
    }
  }
  throw new Error("Não foi possível carregar os dados.");
}

export function apiFieldErrors(error: unknown): Array<{field: string; message: string}> {
  if (!axios.isAxiosError(error)) return [];
  const messages: unknown = error.response?.data?.messages;
  const result: Array<{field: string; message: string}> = [];
  function collect(value: unknown, path: string) {
    if (typeof value === "string") result.push({field: path, message: value
      .replace(/^Length must be between (\d+) and (\d+)\.$/, "Informe de $1 a $2 caracteres.")
      .replace(/^Longer than maximum length (\d+)\.$/, "Informe no máximo $1 caracteres.")
      .replace(/^Not a valid string\.$/, "Informe um texto válido.")
      .replace(/^Not a valid number\.$/, "Informe um número válido.")});
    else if (Array.isArray(value)) value.forEach(v => collect(v, path));
    else if (value && typeof value === "object") Object.entries(value).forEach(([k,v]) => collect(v, path ? path + "." + k : k));
  }
  collect(messages, "");
  return result;
}

export function bffErrorMessage(error: unknown) {
  if (axios.isAxiosError<{ error?: string; message?: string }>(error)) {
    const details = apiFieldErrors(error);
    if (details.length) return details.map(d => d.field + ": " + d.message).join(" · ");
    return (
      error.response?.data?.message ??
      error.response?.data?.error ??
      "Não foi possível carregar os dados."
    );
  }
  return "Não foi possível carregar os dados.";
}
