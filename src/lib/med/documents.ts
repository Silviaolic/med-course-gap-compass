import type { TextDoc } from "./analysis";

export const EXAM_YEARS = ["2024", "2025", "2026"] as const;

export function sameDocument(a: TextDoc, b: TextDoc) {
  return a.name === b.name && a.kind === b.kind && a.year === b.year;
}

export function upsertDocument(docs: TextDoc[], doc: TextDoc) {
  return [...docs.filter((existing) => !sameDocument(existing, doc)), doc];
}

export function questionBookForYear(docs: TextDoc[], year: string) {
  return docs.filter((doc) => doc.kind === "caderno" && doc.year === year).map((doc) => doc.text).join("\n");
}