import type { TextDoc } from "./analysis";

export const EXAM_YEARS = ["2024", "2025", "2026"] as const;
export const COURSE_PERIODS = Array.from({ length: 12 }, (_, i) => String(i + 1));

export function sameDocument(a: TextDoc, b: TextDoc) {
  return a.name === b.name && a.kind === b.kind && a.year === b.year && a.period === b.period;
}

export function upsertDocument(docs: TextDoc[], doc: TextDoc) {
  return [...docs.filter((existing) => !sameDocument(existing, doc)), doc];
}

export function questionBookForYear(docs: TextDoc[], year: string) {
  return docs.filter((doc) => doc.kind === "caderno" && doc.year === year).map((doc) => doc.text).join("\n");
}
/** Syllabi grouped by course period, ordered 1º→12º; syllabi without a period come last. */
export function syllabiByPeriod(docs: TextDoc[]) {
  return docs
    .filter((doc) => doc.kind === "ementa")
    .sort((a, b) => (Number(a.period) || 99) - (Number(b.period) || 99))
    .map((doc) => ({ periodo: doc.period ? `${doc.period}º período` : "período não informado", arquivo: doc.name, text: doc.text }));
}
