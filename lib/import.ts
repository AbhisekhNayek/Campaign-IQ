import Papa from "papaparse";
import { datasetSchema } from "./model";
import { DomainError } from "./engine";
export function parseImport(format: "csv" | "json", content: string) {
  if (format === "json") {
    try {
      return datasetSchema.parse(JSON.parse(content));
    } catch (e) {
      if (e instanceof SyntaxError)
        throw new DomainError("Invalid JSON evidence array");
      throw e;
    }
  }
  const parsed = Papa.parse<Record<string, string>>(
    content.replace(/^\uFEFF/, ""),
    { header: true, skipEmptyLines: "greedy" },
  );
  if (parsed.errors.length)
    throw new DomainError("Invalid CSV: " + parsed.errors[0].code);
  const numeric = ["spend", "impressions", "clicks", "conversions", "revenue"];
  return datasetSchema.parse(
    parsed.data.map((row) =>
      Object.fromEntries(
        Object.entries(row).map(([k, v]) => {
          if (k === "context") {
            if (!v.trim()) return [k, undefined];
            try {
              return [k, JSON.parse(v)];
            } catch {
              throw new DomainError("Invalid JSON in context column");
            }
          }
          if (numeric.includes(k))
            return [
              k,
              v.trim() === "" ? null : /^\d+$/.test(v) ? Number(v) : v,
            ];
          if (k === "availableAt" && !v.trim()) return [k, null];
          if (k === "synthetic")
            return [k, v === "true" ? true : v === "false" ? false : v];
          return [k, v];
        }),
      ),
    ),
  );
}
